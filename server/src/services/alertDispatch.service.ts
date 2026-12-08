import { randomUUID } from 'node:crypto';
import { BloodType, RecipientType, RequestStatus, UrgencyLevel } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import { sendDonorBloodAlertEmail } from './email.service.js';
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
  orgsAlerted: number;
  orgsAlertedTotal: number;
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
 * STEP 7A + 7B SCOPE:
 * - Targets eligible matched DONORS (up to `DEFAULT_MAX_DONORS_PER_ROUND` = 25
 *   closest/best-matched per round).
 * - Targets all eligible matched verified ORGANIZATIONS within the current round
 *   whose net available stock (after active `RESERVED` offers) is positive.
 *
 * UNIFIED LOCK ORDERING INVARIANT (DEADLOCK PREVENTION):
 * Every transaction touching both organizations and blood requests MUST acquire
 * row locks in this exact order:
 *   1. `organizations` (`FOR UPDATE`)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. Downstream tables (`donor_responses` / `org_responses` / `request_alerts`)
 * To preserve this order when starting from `requestId`, we first read the
 * immutable `organization_id` without a lock, then lock `organizations` before
 * locking `blood_requests` and re-reading their states under the locks.
 *
 * IDEMPOTENCY & CONCURRENCY:
 * - Safe to invoke repeatedly or concurrently for the same request.
 * - Counts existing `DONOR` and `ORGANIZATION` alerts in the current round under
 *   the request lock so repeated/parallel calls never exceed the donor cap.
 * - Inserts via `INSERT ... ON CONFLICT (request_id, recipient_type, recipient_id)
 *   DO NOTHING RETURNING id` (Decision 6) so duplicates are impossible and
 *   `donorsAlerted` / `orgsAlerted` reflect only newly inserted rows.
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
    return {
      status: 'SKIPPED',
      donorsAlerted: 0,
      donorsAlertedTotal: 0,
      orgsAlerted: 0,
      orgsAlertedTotal: 0,
    };
  }

  let newlyAlertedDonorIds: string[] = [];

  const summary = await prisma.$transaction(async (tx): Promise<AlertDispatchSummary> => {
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
      return {
        status: 'SKIPPED',
        donorsAlerted: 0,
        donorsAlertedTotal: 0,
        orgsAlerted: 0,
        orgsAlertedTotal: 0,
      };
    }

    const [alreadyAlertedDonorsInRound, alreadyAlertedOrgsInRound] =
      await Promise.all([
        tx.requestAlert.count({
          where: {
            requestId: lockedRequest.id,
            round: lockedRequest.currentRound,
            recipientType: RecipientType.DONOR,
          },
        }),
        tx.requestAlert.count({
          where: {
            requestId: lockedRequest.id,
            round: lockedRequest.currentRound,
            recipientType: RecipientType.ORGANIZATION,
          },
        }),
      ]);

    if (!lockedOrg || !lockedOrg.isVerified || lockedOrg.archivedAt !== null) {
      return {
        status: 'SKIPPED',
        donorsAlerted: 0,
        donorsAlertedTotal: alreadyAlertedDonorsInRound,
        orgsAlerted: 0,
        orgsAlertedTotal: alreadyAlertedOrgsInRound,
      };
    }

    if (lockedRequest.status !== RequestStatus.OPEN) {
      return {
        status: 'SKIPPED',
        donorsAlerted: 0,
        donorsAlertedTotal: alreadyAlertedDonorsInRound,
        orgsAlerted: 0,
        orgsAlertedTotal: alreadyAlertedOrgsInRound,
      };
    }

    // 3. Enforce per-round donor cap across sequential and concurrent dispatches
    const maxDonorsSetting = await tx.appSetting.findUnique({
      where: { key: MAX_DONORS_PER_ROUND_SETTING_KEY },
      select: { value: true },
    });
    const maxDonorsPerRound = parseMaxDonorsPerRound(maxDonorsSetting?.value);

    const remainingDonorQuota = Math.max(
      0,
      maxDonorsPerRound - alreadyAlertedDonorsInRound
    );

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
          donorsAlertedTotal: alreadyAlertedDonorsInRound,
          orgsAlerted: 0,
          orgsAlertedTotal: alreadyAlertedOrgsInRound,
        };
      }
      throw err;
    }

    const selectedDonors =
      remainingDonorQuota > 0
        ? matches.donors.slice(0, remainingDonorQuota)
        : [];
    const selectedOrgs = matches.organizations;

    let donorsAlerted = 0;
    if (selectedDonors.length > 0) {
      const donorAlertIds = selectedDonors.map(() => randomUUID());
      const donorIds = selectedDonors.map((d) => d.userId);

      // 5a. Idempotent donor alert insert guarded by UNIQUE(request_id, recipient_type, recipient_id)
      const insertedDonorRows = await tx.$queryRaw<Array<{ donorId: string }>>`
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
        FROM UNNEST(${donorAlertIds}::uuid[], ${donorIds}::uuid[]) AS u("alert_id", "donor_id")
        ON CONFLICT ("request_id", "recipient_type", "recipient_id") DO NOTHING
        RETURNING "recipient_id" AS "donorId"
      `;
      donorsAlerted = insertedDonorRows.length;
      newlyAlertedDonorIds = insertedDonorRows.map((row) => row.donorId);
    }

    let orgsAlerted = 0;
    if (selectedOrgs.length > 0) {
      const orgAlertIds = selectedOrgs.map(() => randomUUID());
      const orgIds = selectedOrgs.map((o) => o.organizationId);

      // 5b. Idempotent organization alert insert guarded by UNIQUE(request_id, recipient_type, recipient_id)
      const insertedOrgRows = await tx.$queryRaw<Array<{ id: string }>>`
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
          'ORGANIZATION'::"RecipientType",
          u."org_id",
          ${SQL_UTC_NOW}
        FROM UNNEST(${orgAlertIds}::uuid[], ${orgIds}::uuid[]) AS u("alert_id", "org_id")
        ON CONFLICT ("request_id", "recipient_type", "recipient_id") DO NOTHING
        RETURNING "id"
      `;
      orgsAlerted = insertedOrgRows.length;
    }

    const donorsAlertedTotal = alreadyAlertedDonorsInRound + donorsAlerted;
    const orgsAlertedTotal = alreadyAlertedOrgsInRound + orgsAlerted;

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
            scope: 'DONORS_STEP_7A',
          },
        },
      });
    }

    if (orgsAlerted > 0) {
      await tx.auditLog.create({
        data: {
          actorUserId: options?.actorUserId ?? null,
          entityName: 'blood_request',
          entityId: lockedRequest.id,
          action: 'ORG_ALERTS_DISPATCHED',
          newValues: {
            round: lockedRequest.currentRound,
            orgsAlerted,
            orgsAlertedTotal,
            scope: 'ORGANIZATIONS_STEP_7B',
          },
        },
      });
    }

    return {
      status: 'SENT',
      donorsAlerted,
      donorsAlertedTotal,
      orgsAlerted,
      orgsAlertedTotal,
    };
  });

  if (summary.status === 'SENT' && newlyAlertedDonorIds.length > 0) {
    void notifyAlertedDonorsByEmail(requestId, newlyAlertedDonorIds);
  }

  return summary;
}

const BLOOD_TYPE_DISPLAY: Record<BloodType, string> = {
  A_POS: 'A+',
  A_NEG: 'A-',
  B_POS: 'B+',
  B_NEG: 'B-',
  AB_POS: 'AB+',
  AB_NEG: 'AB-',
  O_POS: 'O+',
  O_NEG: 'O-',
};

const URGENCY_DISPLAY_AR: Record<UrgencyLevel, string> = {
  LOW: 'عادي',
  MEDIUM: 'متوسط',
  HIGH: 'مستعجل',
  CRITICAL: 'حرج جداً',
};

async function notifyAlertedDonorsByEmail(
  requestId: string,
  donorIds: string[]
): Promise<void> {
  try {
    const [request, donors] = await Promise.all([
      prisma.bloodRequest.findUnique({
        where: { id: requestId },
        select: {
          bloodType: true,
          urgency: true,
          unitsNeeded: true,
          organization: {
            select: {
              name: true,
              wilaya: { select: { nameAr: true } },
            },
          },
        },
      }),
      prisma.donor.findMany({
        where: {
          userId: { in: donorIds },
          isAvailable: true,
          emailAlertsEnabled: true,
        },
        select: {
          user: { select: { email: true } },
        },
      }),
    ]);

    if (!request || donors.length === 0) return;

    const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const payload = {
      bloodTypeLabel: BLOOD_TYPE_DISPLAY[request.bloodType] ?? request.bloodType,
      urgencyLabel: URGENCY_DISPLAY_AR[request.urgency] ?? request.urgency,
      orgName: request.organization.name,
      wilayaName: request.organization.wilaya.nameAr,
      unitsNeeded: request.unitsNeeded,
      alertsUrl: `${clientBase}/dashboard?tab=alerts`,
    };

    for (const donor of donors) {
      try {
        await sendDonorBloodAlertEmail(donor.user.email, payload);
      } catch (err) {
        console.warn('[alertDispatch] Failed to send donor alert email:', err);
      }
    }
  } catch (err) {
    console.warn('[alertDispatch] Error preparing donor alert emails:', err);
  }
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
    let orgsAlertedTotal = 0;
    try {
      const req = await prisma.bloodRequest.findUnique({
        where: { id: requestId },
        select: { currentRound: true },
      });
      if (req) {
        [donorsAlertedTotal, orgsAlertedTotal] = await Promise.all([
          prisma.requestAlert.count({
            where: {
              requestId,
              round: req.currentRound,
              recipientType: RecipientType.DONOR,
            },
          }),
          prisma.requestAlert.count({
            where: {
              requestId,
              round: req.currentRound,
              recipientType: RecipientType.ORGANIZATION,
            },
          }),
        ]);
      }
    } catch {
      donorsAlertedTotal = 0;
      orgsAlertedTotal = 0;
    }

    return {
      status: 'FAILED',
      donorsAlerted: 0,
      donorsAlertedTotal,
      orgsAlerted: 0,
      orgsAlertedTotal,
    };
  }
}
