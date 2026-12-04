import {
  BloodType,
  CompatibilityMode,
  DonorResponseStatus,
  OrganizationType,
  RecipientType,
  RequestStatus,
  Role,
  UrgencyLevel,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import { getCompatibleDonorBloodTypes } from '../lib/bloodCompatibility.js';
import {
  getMinDaysBetweenDonations,
  isDonorIntervalEligible,
} from './matching.service.js';

/**
 * PLATFORM ASSUMPTION ONLY (NOT A CERTIFIED MEDICAL REFERENCE):
 * Cancelled requests remain visible in the donor's alert inbox for 7 days so
 * donors (especially those who accepted) are notified of the cancellation reason.
 */
export const CANCELLED_ALERT_VISIBILITY_DAYS = 7;
export const DONOR_ALERTS_LIST_LIMIT = 50;

export class DonorAlertServiceError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'DonorAlertServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface DonorAlertOrganizationDto {
  name: string;
  type: OrganizationType;
  wilayaCode: number;
  phone: string;
}

export interface DonorAlertItemDto {
  alertId: string;
  requestId: string;
  bloodType: BloodType;
  urgency: UrgencyLevel;
  compatibilityMode: CompatibilityMode;
  unitsNeeded: number;
  unitsConfirmed: number;
  status: RequestStatus;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  organization: DonorAlertOrganizationDto;
  distanceKm: number;
  myResponse: DonorResponseStatus;
  phoneDisclosedAt: Date | null;
  readAt: Date | null;
  sentAt: Date;
}

export interface DonorAlertReadResultDto {
  alertId: string;
  readAt: Date;
}

export interface DonorAlertResponseResultDto {
  alertId: string;
  requestId: string;
  status: DonorResponseStatus;
  respondedAt: Date;
  phoneDisclosedAt: Date | null;
}

interface RawDonorAlertRow {
  alertId: string;
  requestId: string;
  bloodType: BloodType;
  urgency: UrgencyLevel;
  compatibilityMode: CompatibilityMode;
  unitsNeeded: number;
  unitsConfirmed: number;
  status: RequestStatus;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  organizationName: string;
  organizationType: OrganizationType;
  organizationWilayaCode: number;
  organizationPhone: string;
  distanceKm: number;
  myResponse: DonorResponseStatus;
  phoneDisclosedAt: Date | null;
  readAt: Date | null;
  sentAt: Date;
}

interface LockedOrgEligibilityRow {
  id: string;
  isVerified: boolean;
  archivedAt: Date | null;
}

interface LockedBloodRequestRow {
  id: string;
  organizationId: string;
  bloodType: BloodType;
  compatibilityMode: CompatibilityMode;
  status: RequestStatus;
}

interface LockedDonorRow {
  userId: string;
  role: Role;
  bloodType: BloodType;
  isAvailable: boolean;
}

/**
 * List up to 50 most recent in-platform alerts belonging to the authenticated donor.
 * Includes OPEN requests and CANCELLED requests from the last 7 days only when
 * the donor's response is ACCEPTED (Decision 7: notify consenting responders).
 * Never returns any donor phone, email, coordinates, or other donors' data.
 */
export async function listDonorAlerts(
  donorUserId: string
): Promise<DonorAlertItemDto[]> {
  const donorExists = await prisma.donor.findUnique({
    where: { userId: donorUserId },
    select: { userId: true },
  });

  if (!donorExists) {
    throw new DonorAlertServiceError(404, 'تعذر العثور على سجل المتبرع في النظام.');
  }

  const rows = await prisma.$queryRaw<RawDonorAlertRow[]>`
    SELECT
      ra."id" AS "alertId",
      br."id" AS "requestId",
      br."blood_type" AS "bloodType",
      br."urgency" AS "urgency",
      br."compatibility_mode" AS "compatibilityMode",
      br."units_needed" AS "unitsNeeded",
      br."units_confirmed" AS "unitsConfirmed",
      br."status" AS "status",
      CASE
        WHEN br."status" = 'CANCELLED'::"RequestStatus" THEN br."cancellation_reason"
        ELSE NULL
      END AS "cancellationReason",
      CASE
        WHEN br."status" = 'CANCELLED'::"RequestStatus" THEN br."cancelled_at"
        ELSE NULL
      END AS "cancelledAt",
      o."name" AS "organizationName",
      o."type" AS "organizationType",
      o."wilaya_code" AS "organizationWilayaCode",
      o."phone" AS "organizationPhone",
      ROUND(
        calculate_distance_km(
          d."lat",
          d."lng",
          o."lat",
          o."lng"
        )
      )::int AS "distanceKm",
      COALESCE(dr."status", 'PENDING'::"DonorResponseStatus") AS "myResponse",
      dr."phone_disclosed_at" AS "phoneDisclosedAt",
      ra."read_at" AS "readAt",
      ra."sent_at" AS "sentAt"
    FROM "request_alerts" ra
    INNER JOIN "blood_requests" br
      ON br."id" = ra."request_id"
    INNER JOIN "organizations" o
      ON o."id" = br."organization_id"
    INNER JOIN "donors" d
      ON d."user_id" = ${donorUserId}::uuid
    LEFT JOIN "donor_responses" dr
      ON dr."request_id" = br."id"
      AND dr."donor_id" = ${donorUserId}::uuid
    WHERE ra."recipient_type" = 'DONOR'::"RecipientType"
      AND ra."recipient_id" = ${donorUserId}::uuid
      AND (
        br."status" = 'OPEN'::"RequestStatus"
        OR (
          br."status" = 'CANCELLED'::"RequestStatus"
          AND br."cancelled_at" >= (${SQL_UTC_NOW} - make_interval(days => ${CANCELLED_ALERT_VISIBILITY_DAYS}::int))
          AND dr."status" = 'ACCEPTED'::"DonorResponseStatus"
        )
      )
    ORDER BY ra."sent_at" DESC, ra."id" ASC
    LIMIT ${DONOR_ALERTS_LIST_LIMIT}
  `;

  return rows.map((row) => ({
    alertId: row.alertId,
    requestId: row.requestId,
    bloodType: row.bloodType,
    urgency: row.urgency,
    compatibilityMode: row.compatibilityMode,
    unitsNeeded: Number(row.unitsNeeded),
    unitsConfirmed: Number(row.unitsConfirmed),
    status: row.status,
    cancellationReason: row.cancellationReason ?? null,
    cancelledAt: row.cancelledAt ? new Date(row.cancelledAt) : null,
    organization: {
      name: row.organizationName,
      type: row.organizationType,
      wilayaCode: Number(row.organizationWilayaCode),
      phone: row.organizationPhone,
    },
    distanceKm: Number(row.distanceKm),
    myResponse: row.myResponse,
    phoneDisclosedAt: row.phoneDisclosedAt ? new Date(row.phoneDisclosedAt) : null,
    readAt: row.readAt ? new Date(row.readAt) : null,
    sentAt: new Date(row.sentAt),
  }));
}

/**
 * Mark an alert belonging to the authenticated donor as read (sets `read_at`
 * only the first time). Returns 404 even when the alert belongs to another user
 * to avoid enumeration.
 */
export async function markDonorAlertRead(
  donorUserId: string,
  alertId: string
): Promise<DonorAlertReadResultDto> {
  const updated = await prisma.$queryRaw<Array<{ alertId: string; readAt: Date }>>`
    UPDATE "request_alerts"
    SET "read_at" = COALESCE("read_at", ${SQL_UTC_NOW})
    WHERE "id" = ${alertId}::uuid
      AND "recipient_type" = 'DONOR'::"RecipientType"
      AND "recipient_id" = ${donorUserId}::uuid
    RETURNING "id" AS "alertId", "read_at" AS "readAt"
  `;

  if (updated.length === 0) {
    throw new DonorAlertServiceError(404, 'لم يتم العثور على التنبيه المطلوب.');
  }

  return {
    alertId: updated[0].alertId,
    readAt: new Date(updated[0].readAt),
  };
}

/**
 * Record donor ACCEPTED / DECLINED response for an alert owned by the donor.
 *
 * UNIFIED LOCK ORDERING INVARIANT (DEADLOCK PREVENTION):
 *   1. `organizations` (`FOR UPDATE`)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. `donors` (`FOR UPDATE`)
 *   4. `donor_responses` (`upsert` guarded by `UNIQUE(request_id, donor_id)`)
 *
 * WHY WE LOCK THE REQUESTING ORGANIZATION ROW (`organizations ... FOR UPDATE`):
 * - Prevents donor acceptance from racing with concurrent organization
 *   suspension/archiving or request cancellation, and keeps the global lock
 *   order identical to `cancelBloodRequest`, `dispatchAlertsForRequest`, and
 *   `archiveOrganization`.
 * - Known trade-off: this serializes concurrent donor responses and new blood
 *   request creations for the same organization, which is acceptable because
 *   this transaction is short and does not touch `blood_stock`.
 *
 * CONSENT WITHDRAWAL INVARIANT:
 * - Withdrawing prior consent (`ACCEPTED` -> `DECLINED`) is ALWAYS allowed as
 *   long as the caller owns the alert and holds `Role.DONOR`, regardless of
 *   the request status (`OPEN`, `CANCELLED`, etc.) or requesting org status
 *   (verified, suspended, archived), and records `CONSENT_WITHDRAWN`.
 * - New declines (without prior `ACCEPTED`) and all acceptances still require
 *   an `OPEN` request and a verified, non-archived requesting organization.
 * - Re-validates all server-side eligibility rules under locks on ACCEPTED.
 * - Never modifies `blood_requests.units_confirmed` (deferred to Step 9).
 * - Never writes donor phone/email/coordinates to `audit_logs`.
 */
export async function respondToDonorAlert(
  donorUserId: string,
  alertId: string,
  nextStatus: 'ACCEPTED' | 'DECLINED'
): Promise<DonorAlertResponseResultDto> {
  const alertLookup = await prisma.requestAlert.findFirst({
    where: {
      id: alertId,
      recipientType: RecipientType.DONOR,
      recipientId: donorUserId,
    },
    select: {
      id: true,
      requestId: true,
      request: {
        select: {
          organizationId: true,
        },
      },
    },
  });

  if (!alertLookup) {
    throw new DonorAlertServiceError(404, 'لم يتم العثور على التنبيه المطلوب.');
  }

  return prisma.$transaction(async (tx) => {
    // 1. Lock requesting organization first
    const lockedOrgs = await tx.$queryRaw<LockedOrgEligibilityRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${alertLookup.request.organizationId}::uuid
      FOR UPDATE
    `;

    // 2. Lock blood request second
    const lockedRequests = await tx.$queryRaw<LockedBloodRequestRow[]>`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "compatibility_mode" AS "compatibilityMode",
        "status"
      FROM "blood_requests"
      WHERE "id" = ${alertLookup.requestId}::uuid
        AND "organization_id" = ${alertLookup.request.organizationId}::uuid
      FOR UPDATE
    `;

    const verifiedAlert = await tx.requestAlert.findFirst({
      where: {
        id: alertId,
        recipientType: RecipientType.DONOR,
        recipientId: donorUserId,
      },
      select: { id: true },
    });

    if (!verifiedAlert || lockedRequests.length === 0) {
      throw new DonorAlertServiceError(404, 'لم يتم العثور على التنبيه المطلوب.');
    }

    const lockedOrg = lockedOrgs[0];
    const lockedRequest = lockedRequests[0];

    // 3. Lock donor row third
    const lockedDonors = await tx.$queryRaw<LockedDonorRow[]>`
      SELECT
        d."user_id" AS "userId",
        u."role" AS "role",
        d."blood_type" AS "bloodType",
        d."is_available" AS "isAvailable"
      FROM "donors" d
      INNER JOIN "users" u
        ON u."id" = d."user_id"
      WHERE d."user_id" = ${donorUserId}::uuid
      FOR UPDATE OF d
    `;

    const lockedDonor = lockedDonors[0];
    if (!lockedDonor || lockedDonor.role !== Role.DONOR) {
      throw new DonorAlertServiceError(
        403,
        'هذا الحساب غير مؤهل للاستجابة كمتبرع.',
        'DONOR_ROLE_REQUIRED'
      );
    }

    const existingResponse = await tx.donorResponse.findUnique({
      where: {
        requestId_donorId: {
          requestId: lockedRequest.id,
          donorId: donorUserId,
        },
      },
      select: {
        id: true,
        status: true,
        respondedAt: true,
        phoneDisclosedAt: true,
      },
    });

    const isConsentWithdrawal =
      nextStatus === 'DECLINED' &&
      existingResponse?.status === DonorResponseStatus.ACCEPTED;

    if (!isConsentWithdrawal) {
      if (lockedRequest.status !== RequestStatus.OPEN) {
        throw new DonorAlertServiceError(
          409,
          'لم تعد حالة طلب الدم مفتوحة للاستجابة.',
          'REQUEST_NOT_OPEN'
        );
      }

      if (!lockedOrg || !lockedOrg.isVerified || lockedOrg.archivedAt !== null) {
        throw new DonorAlertServiceError(
          409,
          'المؤسسة الطالبة غير مؤهلة حاليًا لتلقي الاستجابات.',
          'REQUESTING_ORG_INELIGIBLE'
        );
      }
    }

    if (nextStatus === 'DECLINED') {
      if (existingResponse?.status === DonorResponseStatus.DECLINED) {
        return {
          alertId,
          requestId: lockedRequest.id,
          status: existingResponse.status,
          respondedAt: existingResponse.respondedAt,
          phoneDisclosedAt: existingResponse.phoneDisclosedAt,
        };
      }

      const now = new Date();
      const saved = await tx.donorResponse.upsert({
        where: {
          requestId_donorId: {
            requestId: lockedRequest.id,
            donorId: donorUserId,
          },
        },
        update: {
          status: DonorResponseStatus.DECLINED,
          respondedAt: now,
        },
        create: {
          requestId: lockedRequest.id,
          donorId: donorUserId,
          status: DonorResponseStatus.DECLINED,
          respondedAt: now,
        },
        select: {
          id: true,
          status: true,
          respondedAt: true,
          phoneDisclosedAt: true,
        },
      });

      const oldStatus = existingResponse?.status ?? null;
      await tx.auditLog.create({
        data: {
          actorUserId: donorUserId,
          entityName: 'donor_response',
          entityId: saved.id,
          action: 'DONOR_RESPONDED',
          oldValues: oldStatus ? { status: oldStatus } : undefined,
          newValues: {
            status: DonorResponseStatus.DECLINED,
            requestId: lockedRequest.id,
            alertId,
          },
        },
      });

      if (oldStatus === DonorResponseStatus.ACCEPTED) {
        await tx.auditLog.create({
          data: {
            actorUserId: donorUserId,
            entityName: 'donor_response',
            entityId: saved.id,
            action: 'CONSENT_WITHDRAWN',
            oldValues: { status: DonorResponseStatus.ACCEPTED },
            newValues: {
              status: DonorResponseStatus.DECLINED,
              requestId: lockedRequest.id,
              alertId,
            },
          },
        });
      }

      return {
        alertId,
        requestId: lockedRequest.id,
        status: saved.status,
        respondedAt: saved.respondedAt,
        phoneDisclosedAt: saved.phoneDisclosedAt,
      };
    }

    // ACCEPTED path: Re-validate donor eligibility under lock
    if (!lockedDonor.isAvailable) {
      throw new DonorAlertServiceError(
        409,
        'حالتك الحالية غير جاهزة للتبرع. يرجى تفعيل الجاهزية أولًا.',
        'DONOR_NOT_AVAILABLE'
      );
    }

    const minDonationIntervalDays = await getMinDaysBetweenDonations(tx);
    const intervalEligible = await isDonorIntervalEligible(
      tx,
      donorUserId,
      minDonationIntervalDays
    );

    if (!intervalEligible) {
      throw new DonorAlertServiceError(
        409,
        'لم ينقضِ الفاصل الزمني المطلوب منذ آخر تبرع مسجل.',
        'DONOR_INTERVAL_NOT_ELAPSED'
      );
    }

    const compatibleTypes = getCompatibleDonorBloodTypes(
      lockedRequest.bloodType,
      lockedRequest.compatibilityMode
    );
    if (!compatibleTypes.includes(lockedDonor.bloodType)) {
      throw new DonorAlertServiceError(
        409,
        'فصيلة دمك المسجلة لا تتطابق مع متطلبات هذا الطلب.',
        'DONOR_BLOOD_TYPE_INCOMPATIBLE'
      );
    }

    if (existingResponse?.status === DonorResponseStatus.ACCEPTED) {
      return {
        alertId,
        requestId: lockedRequest.id,
        status: existingResponse.status,
        respondedAt: existingResponse.respondedAt,
        phoneDisclosedAt: existingResponse.phoneDisclosedAt,
      };
    }

    const now = new Date();
    const saved = await tx.donorResponse.upsert({
      where: {
        requestId_donorId: {
          requestId: lockedRequest.id,
          donorId: donorUserId,
        },
      },
      update: {
        status: DonorResponseStatus.ACCEPTED,
        respondedAt: now,
      },
      create: {
        requestId: lockedRequest.id,
        donorId: donorUserId,
        status: DonorResponseStatus.ACCEPTED,
        respondedAt: now,
      },
      select: {
        id: true,
        status: true,
        respondedAt: true,
        phoneDisclosedAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: donorUserId,
        entityName: 'donor_response',
        entityId: saved.id,
        action: 'DONOR_RESPONDED',
        oldValues: existingResponse ? { status: existingResponse.status } : undefined,
        newValues: {
          status: DonorResponseStatus.ACCEPTED,
          requestId: lockedRequest.id,
          alertId,
        },
      },
    });

    return {
      alertId,
      requestId: lockedRequest.id,
      status: saved.status,
      respondedAt: saved.respondedAt,
      phoneDisclosedAt: saved.phoneDisclosedAt,
    };
  });
}
