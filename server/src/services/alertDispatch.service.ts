import { randomUUID } from 'node:crypto';
import { RecipientType, RequestStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import {
  findMatchesForRequest,
  InvalidMatchingOptionsError,
  MatchingRequestingOrganizationIneligibleError,
  MatchingRequestNotFoundError,
  MatchingRequestNotOpenError,
} from './matching.service.js';

/**
 * PLATFORM ASSUMPTION ONLY (NOT A CERTIFIED MEDICAL REFERENCE):
 * Maximum number of donors alerted per round to avoid donor fatigue and alert
 * flooding in dense urban areas. Can be overridden via `app_settings` key
 * `max_donors_per_round` when present.
 */
export const DEFAULT_MAX_DONORS_PER_ROUND = 25;
export const MAX_DONORS_PER_ROUND_SETTING_KEY = 'max_donors_per_round';

export type AlertDispatchStatus = 'SENT' | 'FAILED' | 'SKIPPED';

export interface AlertDispatchSummary {
  status: AlertDispatchStatus;
  donorsAlerted: number;
  donorsAlertedTotal: number;
}

export interface DispatchAlertsOptions {
  actorUserId?: string;
}

interface LockedOrgRow {
  id: string;
  isVerified: boolean;
  archivedAt: Date | null;
}

interface LockedRequestRow {
  id: string;
  organizationId: string;
  status: RequestStatus;
  currentRound: number;
}

function parseMaxDonorsPerRound(raw: string | undefined): number {
  if (!raw) return DEFAULT_MAX_DONORS_PER_ROUND;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return DEFAULT_MAX_DONORS_PER_ROUND;
  }
  return parsed;
}

/**
 * Dispatch in-platform alerts for the current round of an OPEN blood request.
 *
 * STEP 7A SCOPE:
 * - Targets eligible matched DONORS only (up to `DEFAULT_MAX_DONORS_PER_ROUND` = 25
 *   closest/best-matched per round).
 * - Matched organizations returned by `findMatchesForRequest` are intentionally
 *   ignored here; organization alerting/responses are deferred to Step 7B.
 *
 * UNIFIED LOCK ORDERING INVARIANT (DEADLOCK PREVENTION):
 * Every transaction touching both organizations and blood requests MUST acquire
 * row locks in this exact order:
 *   1. `organizations` (`FOR UPDATE`)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. Downstream tables (`donor_responses` / `donors` / `request_alerts`)
 * To preserve this order when starting from `requestId`, we first read the
 * immutable `organization_id` without a lock, then lock `organizations` before
 * locking `blood_requests` and re-reading their states under the locks.
 *
 * IDEMPOTENCY & CONCURRENCY:
 * - Safe to invoke repeatedly or concurrently for the same request.
 * - Counts existing `DONOR` alerts in the current round under the request lock
 *   so repeated/parallel calls never exceed the per-round cap.
 * - Inserts via `INSERT ... ON CONFLICT (request_id, recipient_type, recipient_id)
 *   DO NOTHING RETURNING id` (Decision 6) so duplicates are impossible and
 *   `donorsAlerted` reflects only newly inserted rows.
 */
export async function dispatchAlertsForRequest(
  requestId: string,
  options?: DispatchAlertsOptions
): Promise<AlertDispatchSummary> {
  const initialRequest = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!initialRequest) {
    return { status: 'SKIPPED', donorsAlerted: 0, donorsAlertedTotal: 0 };
  }

  return prisma.$transaction(async (tx) => {
    // 1. Lock organization row first (matches cancelBloodRequest & archiveOrganization)
    const lockedOrgs = await tx.$queryRaw<LockedOrgRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${initialRequest.organizationId}::uuid
      FOR UPDATE
    `;

    // 2. Lock blood request row second and re-verify OPEN state under lock
    const lockedRequests = await tx.$queryRaw<LockedRequestRow[]>`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "status",
        "current_round" AS "currentRound"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
        AND "organization_id" = ${initialRequest.organizationId}::uuid
      FOR UPDATE
    `;

    const lockedOrg = lockedOrgs[0];
    const lockedRequest = lockedRequests[0];

    if (!lockedRequest) {
      return { status: 'SKIPPED', donorsAlerted: 0, donorsAlertedTotal: 0 };
    }

    const alreadyAlertedInRound = await tx.requestAlert.count({
      where: {
        requestId: lockedRequest.id,
        round: lockedRequest.currentRound,
        recipientType: RecipientType.DONOR,
      },
    });

    if (!lockedOrg || !lockedOrg.isVerified || lockedOrg.archivedAt !== null) {
      return {
        status: 'SKIPPED',
        donorsAlerted: 0,
        donorsAlertedTotal: alreadyAlertedInRound,
      };
    }

    if (lockedRequest.status !== RequestStatus.OPEN) {
      return {
        status: 'SKIPPED',
        donorsAlerted: 0,
        donorsAlertedTotal: alreadyAlertedInRound,
      };
    }

    // 3. Enforce per-round donor cap across sequential and concurrent dispatches
    const maxDonorsSetting = await tx.appSetting.findUnique({
      where: { key: MAX_DONORS_PER_ROUND_SETTING_KEY },
      select: { value: true },
    });
    const maxDonorsPerRound = parseMaxDonorsPerRound(maxDonorsSetting?.value);

    const remainingQuota = Math.max(0, maxDonorsPerRound - alreadyAlertedInRound);
    if (remainingQuota === 0) {
      return {
        status: 'SENT',
        donorsAlerted: 0,
        donorsAlertedTotal: alreadyAlertedInRound,
      };
    }

    // 4. Run geographic & compatibility matching on the same transaction
    let matches;
    try {
      matches = await findMatchesForRequest(lockedRequest.id, undefined, tx);
    } catch (err) {
      if (
        err instanceof MatchingRequestingOrganizationIneligibleError ||
        err instanceof MatchingRequestNotOpenError ||
        err instanceof MatchingRequestNotFoundError
      ) {
        return {
          status: 'SKIPPED',
          donorsAlerted: 0,
          donorsAlertedTotal: alreadyAlertedInRound,
        };
      }
      throw err;
    }

    // Step 7A: Intentionally ignore `matches.organizations` until Step 7B.
    const selectedDonors = matches.donors.slice(0, remainingQuota);
    if (selectedDonors.length === 0) {
      return {
        status: 'SENT',
        donorsAlerted: 0,
        donorsAlertedTotal: alreadyAlertedInRound,
      };
    }

    const alertIds = selectedDonors.map(() => randomUUID());
    const donorIds = selectedDonors.map((d) => d.userId);

    // 5. Idempotent insert guarded by UNIQUE(request_id, recipient_type, recipient_id)
    const insertedRows = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO "request_alerts" (
        "id",
        "request_id",
        "round",
        "recipient_type",
        "recipient_id",
        "sent_at"
      )
      SELECT
        u."alert_id",
        ${lockedRequest.id}::uuid,
        ${lockedRequest.currentRound}::int,
        'DONOR'::"RecipientType",
        u."donor_id",
        ${SQL_UTC_NOW}
      FROM UNNEST(${alertIds}::uuid[], ${donorIds}::uuid[]) AS u("alert_id", "donor_id")
      ON CONFLICT ("request_id", "recipient_type", "recipient_id") DO NOTHING
      RETURNING "id"
    `;

    const donorsAlerted = insertedRows.length;
    const donorsAlertedTotal = alreadyAlertedInRound + donorsAlerted;

    if (donorsAlerted > 0) {
      await tx.auditLog.create({
        data: {
          actorUserId: options?.actorUserId ?? null,
          entityName: 'blood_request',
          entityId: lockedRequest.id,
          action: 'DONOR_ALERTS_DISPATCHED',
          newValues: {
            round: lockedRequest.currentRound,
            donorsAlerted,
            donorsAlertedTotal,
            scope: 'DONORS_ONLY_STEP_7A',
          },
        },
      });
    }

    return {
      status: 'SENT',
      donorsAlerted,
      donorsAlertedTotal,
    };
  });
}

/**
 * Execute alert dispatch without failing the caller on unexpected errors.
 * Never logs any donor identifiers, coordinates, or contact details.
 */
export async function dispatchAlertsSafely(
  requestId: string,
  options?: DispatchAlertsOptions
): Promise<AlertDispatchSummary> {
  try {
    return await dispatchAlertsForRequest(requestId, options);
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    const errorCode =
      err instanceof InvalidMatchingOptionsError ? err.code : 'DISPATCH_FAILED';
    console.error(
      `[alertDispatch] Failed to dispatch alerts for request ${requestId}: ${errorName} (${errorCode})`
    );

    let donorsAlertedTotal = 0;
    try {
      const req = await prisma.bloodRequest.findUnique({
        where: { id: requestId },
        select: { currentRound: true },
      });
      if (req) {
        donorsAlertedTotal = await prisma.requestAlert.count({
          where: {
            requestId,
            round: req.currentRound,
            recipientType: RecipientType.DONOR,
          },
        });
      }
    } catch {
      donorsAlertedTotal = 0;
    }

    return {
      status: 'FAILED',
      donorsAlerted: 0,
      donorsAlertedTotal,
    };
  }
}
