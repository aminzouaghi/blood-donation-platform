import cron, { type ScheduledTask } from 'node-cron';
import { OrgResponseStatus, RequestStatus, UrgencyLevel } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import { dispatchAlertsSafely } from './alertDispatch.service.js';
import { purgeExpiredDeletedAccounts } from './accountDeletion.service.js';
import {
  DEFAULT_ROUND_2_RADIUS_KM,
  DEFAULT_ROUND_3_FALLBACK_RADIUS_KM,
  MAX_MATCHING_RADIUS_KM,
} from './matching.service.js';

/**
 * PLATFORM ASSUMPTIONS ONLY (NOT A CERTIFIED MEDICAL REFERENCE):
 * Default round wait times (minutes) before escalating an unfulfilled OPEN request
 * and default cron schedule, overridable via `app_settings` and `CRON_ESCALATION_SCHEDULE`.
 */
export const DEFAULT_WAIT_TIME_MINUTES: Readonly<Record<UrgencyLevel, number>> = {
  CRITICAL: 10,
  HIGH: 30,
  MEDIUM: 60,
  LOW: 120,
};

export const DEFAULT_CRON_ESCALATION_SCHEDULE = '*/5 * * * *';

export interface EscalationSweepSummary {
  expiredReservationsCount: number;
  escalatedRequestsCount: number;
  skippedCoveredCount: number;
  alertsDispatchedCount: number;
}

interface EscalationSettings {
  waitMinutes: Record<UrgencyLevel, number>;
  round2RadiusKm: number;
  round3RadiusKm: number;
}

interface CandidateRequestRow {
  id: string;
}

interface LockedOrgRow {
  id: string;
  isVerified: boolean;
  archivedAt: Date | null;
}

interface LockedRequestRow {
  id: string;
  organizationId: string;
  urgency: UrgencyLevel;
  unitsNeeded: number;
  unitsConfirmed: number;
  status: RequestStatus;
  currentRound: number;
  currentRadiusKm: number;
  isDue: boolean;
}

let isSweepRunning = false;
let scheduledTask: ScheduledTask | null = null;

function parsePositiveIntSetting(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parseRadiusSetting(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_MATCHING_RADIUS_KM) {
    return fallback;
  }
  return parsed;
}

async function loadEscalationSettings(): Promise<EscalationSettings> {
  const settings = await prisma.appSetting.findMany({
    where: {
      key: {
        in: [
          'wait_time_minutes_critical',
          'wait_time_minutes_high',
          'wait_time_minutes_medium',
          'wait_time_minutes_low',
          'round_2_radius_km',
          'round_3_radius_km',
        ],
      },
    },
    select: { key: true, value: true },
  });

  const map = new Map(settings.map((s) => [s.key, s.value]));

  return {
    waitMinutes: {
      CRITICAL: parsePositiveIntSetting(
        map.get('wait_time_minutes_critical'),
        DEFAULT_WAIT_TIME_MINUTES.CRITICAL
      ),
      HIGH: parsePositiveIntSetting(
        map.get('wait_time_minutes_high'),
        DEFAULT_WAIT_TIME_MINUTES.HIGH
      ),
      MEDIUM: parsePositiveIntSetting(
        map.get('wait_time_minutes_medium'),
        DEFAULT_WAIT_TIME_MINUTES.MEDIUM
      ),
      LOW: parsePositiveIntSetting(
        map.get('wait_time_minutes_low'),
        DEFAULT_WAIT_TIME_MINUTES.LOW
      ),
    },
    round2RadiusKm: parseRadiusSetting(
      map.get('round_2_radius_km'),
      DEFAULT_ROUND_2_RADIUS_KM
    ),
    round3RadiusKm: parseRadiusSetting(
      map.get('round_3_radius_km'),
      DEFAULT_ROUND_3_FALLBACK_RADIUS_KM
    ),
  };
}

/**
 * Mark active `RESERVED` organization offers whose `expires_at <= SQL_UTC_NOW`
 * as `EXPIRED` and record `ORG_RESERVATION_EXPIRED` in `audit_logs`.
 */
export async function expireStaleReservations(): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const expiredRows = await tx.$queryRaw<
      Array<{
        id: string;
        requestId: string;
        organizationId: string;
        bloodType: string;
        unitsOffered: number;
      }>
    >`
      UPDATE "org_responses"
      SET "status" = 'EXPIRED'::"OrgResponseStatus",
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "status" = 'RESERVED'::"OrgResponseStatus"
        AND "expires_at" IS NOT NULL
        AND "expires_at" <= ${SQL_UTC_NOW}
      RETURNING
        "id",
        "request_id" AS "requestId",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_offered"::int AS "unitsOffered"
    `;

    if (expiredRows.length > 0) {
      await tx.auditLog.createMany({
        data: expiredRows.map((row) => ({
          actorUserId: null,
          entityName: 'org_response',
          entityId: row.id,
          action: 'ORG_RESERVATION_EXPIRED',
          oldValues: { status: OrgResponseStatus.RESERVED },
          newValues: {
            status: OrgResponseStatus.EXPIRED,
            requestId: row.requestId,
            organizationId: row.organizationId,
            bloodType: row.bloodType,
            unitsOffered: row.unitsOffered,
          },
        })),
      });
    }

    return expiredRows.length;
  });
}

async function tryEscalateSingleRequest(
  requestId: string,
  settings: EscalationSettings
): Promise<'ESCALATED' | 'SKIPPED_COVERED' | 'SKIPPED'> {
  const initial = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: { id: true, organizationId: true },
  });
  if (!initial) return 'SKIPPED';

  const outcome = await prisma.$transaction(async (tx) => {
    // Unified lock ordering: 1. organizations -> 2. blood_requests
    const lockedOrgs = await tx.$queryRaw<LockedOrgRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${initial.organizationId}::uuid
      FOR UPDATE
    `;

    const lockedOrg = lockedOrgs[0];
    if (!lockedOrg || !lockedOrg.isVerified || lockedOrg.archivedAt !== null) {
      return 'SKIPPED' as const;
    }

    const lockedRequests = await tx.$queryRaw<LockedRequestRow[]>`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "urgency",
        "units_needed"::int AS "unitsNeeded",
        "units_confirmed"::int AS "unitsConfirmed",
        "status",
        "current_round"::int AS "currentRound",
        "current_radius_km" AS "currentRadiusKm",
        (
          CASE "urgency"
            WHEN 'CRITICAL'::"UrgencyLevel" THEN "round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.CRITICAL}::int))
            WHEN 'HIGH'::"UrgencyLevel" THEN "round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.HIGH}::int))
            WHEN 'MEDIUM'::"UrgencyLevel" THEN "round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.MEDIUM}::int))
            ELSE "round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.LOW}::int))
          END
        ) AS "isDue"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
        AND "organization_id" = ${initial.organizationId}::uuid
      FOR UPDATE
    `;

    const lockedRequest = lockedRequests[0];
    if (
      !lockedRequest ||
      lockedRequest.status !== RequestStatus.OPEN ||
      lockedRequest.currentRound >= 4 ||
      !lockedRequest.isDue
    ) {
      return 'SKIPPED' as const;
    }

    // Do not escalate while active unexpired reservations already cover remaining need
    const activeReservedRows = await tx.$queryRaw<Array<{ reservedUnits: number }>>`
      SELECT COALESCE(SUM("units_offered"), 0)::int AS "reservedUnits"
      FROM "org_responses"
      WHERE "request_id" = ${lockedRequest.id}::uuid
        AND "status" = 'RESERVED'::"OrgResponseStatus"
        AND "expires_at" > ${SQL_UTC_NOW}
    `;
    const activeReserved = Number(activeReservedRows[0]?.reservedUnits ?? 0);
    const remainingUnreservedNeed =
      lockedRequest.unitsNeeded - lockedRequest.unitsConfirmed - activeReserved;

    if (remainingUnreservedNeed <= 0) {
      return 'SKIPPED_COVERED' as const;
    }

    const nextRound = lockedRequest.currentRound + 1;
    const nextRadiusKm =
      nextRound === 2
        ? settings.round2RadiusKm
        : nextRound === 3
        ? settings.round3RadiusKm
        : 0;

    await tx.$queryRaw`
      UPDATE "blood_requests"
      SET "current_round" = ${nextRound}::int,
          "current_radius_km" = ${nextRadiusKm}::double precision,
          "round_started_at" = ${SQL_UTC_NOW},
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "id" = ${lockedRequest.id}::uuid
        AND "status" = 'OPEN'::"RequestStatus"
        AND "current_round" = ${lockedRequest.currentRound}::int
    `;

    await tx.auditLog.create({
      data: {
        actorUserId: null,
        entityName: 'blood_request',
        entityId: lockedRequest.id,
        action: 'BLOOD_REQUEST_ESCALATED',
        oldValues: {
          currentRound: lockedRequest.currentRound,
          currentRadiusKm: lockedRequest.currentRadiusKm,
        },
        newValues: {
          currentRound: nextRound,
          currentRadiusKm: nextRadiusKm,
        },
      },
    });

    return 'ESCALATED' as const;
  });

  return outcome;
}

/**
 * Execute one full escalation sweep:
 * 1) Expire overdue `RESERVED` offers (`RESERVED` -> `EXPIRED`).
 * 2) Promote overdue `OPEN` requests (owned by verified, non-archived orgs, not
 *    fully covered by active reservations) to the next round (`1 -> 2 -> 3 -> 4`)
 *    and dispatch alerts for the new round.
 */
export async function runEscalationSweep(): Promise<EscalationSweepSummary> {
  if (isSweepRunning) {
    return {
      expiredReservationsCount: 0,
      escalatedRequestsCount: 0,
      skippedCoveredCount: 0,
      alertsDispatchedCount: 0,
    };
  }

  isSweepRunning = true;
  try {
    await purgeExpiredDeletedAccounts();
    const expiredReservationsCount = await expireStaleReservations();
    const settings = await loadEscalationSettings();

    const candidates = await prisma.$queryRaw<CandidateRequestRow[]>`
      SELECT br."id"
      FROM "blood_requests" br
      INNER JOIN "organizations" o
        ON o."id" = br."organization_id"
      WHERE br."status" = 'OPEN'::"RequestStatus"
        AND br."current_round" < 4
        AND o."is_verified" = TRUE
        AND o."archived_at" IS NULL
        AND (
          CASE br."urgency"
            WHEN 'CRITICAL'::"UrgencyLevel" THEN br."round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.CRITICAL}::int))
            WHEN 'HIGH'::"UrgencyLevel" THEN br."round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.HIGH}::int))
            WHEN 'MEDIUM'::"UrgencyLevel" THEN br."round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.MEDIUM}::int))
            ELSE br."round_started_at" <= (${SQL_UTC_NOW} - make_interval(mins => ${settings.waitMinutes.LOW}::int))
          END
        )
      ORDER BY br."round_started_at" ASC
    `;

    let escalatedRequestsCount = 0;
    let skippedCoveredCount = 0;
    let alertsDispatchedCount = 0;

    for (const candidate of candidates) {
      const result = await tryEscalateSingleRequest(candidate.id, settings);
      if (result === 'ESCALATED') {
        escalatedRequestsCount += 1;
        const dispatchRes = await dispatchAlertsSafely(candidate.id);
        alertsDispatchedCount += dispatchRes.donorsAlerted + dispatchRes.orgsAlerted;
      } else if (result === 'SKIPPED_COVERED') {
        skippedCoveredCount += 1;
      }
    }

    return {
      expiredReservationsCount,
      escalatedRequestsCount,
      skippedCoveredCount,
      alertsDispatchedCount,
    };
  } finally {
    isSweepRunning = false;
  }
}

export function startEscalationScheduler(): ScheduledTask {
  if (scheduledTask) {
    return scheduledTask;
  }

  const rawSchedule = process.env.CRON_ESCALATION_SCHEDULE?.trim();
  const schedule =
    rawSchedule && cron.validate(rawSchedule)
      ? rawSchedule
      : DEFAULT_CRON_ESCALATION_SCHEDULE;

  void purgeExpiredDeletedAccounts().catch((err) => {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[account-purge] Startup purge failed: ${msg}`);
  });

  scheduledTask = cron.schedule(schedule, () => {
    void runEscalationSweep().catch((err) => {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error(`[escalation] Scheduled sweep failed: ${msg}`);
    });
  });

  return scheduledTask;
}

export function stopEscalationScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}
