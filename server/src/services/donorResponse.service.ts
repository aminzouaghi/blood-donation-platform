import {
  BloodType,
  DonorResponseStatus,
  RequestStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW, SQL_UTC_TODAY } from '../lib/sqlTime.js';
import { OrgActorContext } from './bloodRequest.service.js';

/**
 * PLATFORM ASSUMPTION ONLY (NOT A CERTIFIED MEDICAL REFERENCE):
 * Per-user DB-backed rate limit for donor phone disclosure so a single
 * authorized staff/manager user cannot harvest donor phone numbers across
 * different responses or server restarts.
 */
export const DISCLOSURE_RATE_LIMIT_WINDOW_MINUTES = 15;
export const DISCLOSURE_RATE_LIMIT_MAX_COUNT = 20;

const ORG_NOT_FOUND_MESSAGE = 'لم يتم العثور على المؤسسة الصحية.';
const ORG_ARCHIVED_MESSAGE =
  'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.';
const ORG_PENDING_MESSAGE =
  'المؤسسة قيد التدقيق الإداري ولم يتم اعتمادها بعد. لا يمكن تنفيذ هذا الإجراء قبل التوثيق.';
const ORG_SUSPENDED_MESSAGE =
  'تم تعليق توثيق هذه المؤسسة. لا يمكن الوصول إلى استجابات المتبرعين أو أرقامهم أثناء التعليق.';
const REQUEST_NOT_FOUND_MESSAGE = 'لم يتم العثور على طلب الدم المطلوب.';
const REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE =
  'ليس لديك الصلاحية للوصول إلى طلب يخص مؤسسة أخرى.';
const RESPONSE_NOT_FOUND_MESSAGE =
  'لم يتم العثور على استجابة المتبرع المطلوبة لهذا الطلب.';
const REQUEST_NOT_OPEN_MESSAGE =
  'لا يمكن كشف رقم هاتف المتبرع لأن طلب الدم لم يعد مفتوحًا.';
const RESPONSE_NOT_ACCEPTED_MESSAGE =
  'لا يمكن كشف رقم الهاتف إلا عندما تكون استجابة المتبرع في حالة موافقة نشطة.';
const DONOR_UNAVAILABLE_MESSAGE =
  'المتبرع لم يعد متاحًا للتبرع حاليًا، لذا لا يمكن كشف رقم هاتفه.';
const DISCLOSURE_RATE_LIMIT_MESSAGE = `تم تجاوز الحد المسموح به لطلبات كشف أرقام المتبرعين (${DISCLOSURE_RATE_LIMIT_MAX_COUNT} طلبًا خلال ${DISCLOSURE_RATE_LIMIT_WINDOW_MINUTES} دقيقة). يرجى المحاولة لاحقًا.`;

export class DonorResponseServiceError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'DonorResponseServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface RequestDonorResponsesSummaryDto {
  alerted: number;
  accepted: number;
  declined: number;
  pending: number;
}

export interface AcceptedDonorResponseItemDto {
  responseId: string;
  bloodType: BloodType;
  distanceKm: number;
  respondedAt: Date;
  phoneDisclosed: boolean;
  donationConfirmed: boolean;
}

export interface RequestDonorResponsesListDto {
  summary: RequestDonorResponsesSummaryDto;
  accepted: AcceptedDonorResponseItemDto[];
}

export interface ConfirmDonorDonationResultDto {
  donationId: string;
  requestId: string;
  responseId: string;
  units: number;
  unitsConfirmed: number;
  unitsNeeded: number;
  requestStatus: RequestStatus;
}

export interface DiscloseDonorContactResultDto {
  phone: string;
}

interface OrgStateRow {
  id: string;
  isVerified: boolean;
  suspendedAt: Date | null;
  archivedAt: Date | null;
}

interface RawSummaryRow {
  alerted: number;
  accepted: number;
  declined: number;
}

interface RawAcceptedDonorRow {
  responseId: string;
  bloodType: BloodType;
  distanceKm: number;
  respondedAt: Date;
  phoneDisclosed: boolean;
  donationConfirmed: boolean;
}

interface LockedRequestRow {
  id: string;
  organizationId: string;
  status: RequestStatus;
}

interface LockedDonorContactRow {
  userId: string;
  role: Role;
  isAvailable: boolean;
  phone: string;
}

interface LockedDonorResponseRow {
  id: string;
  requestId: string;
  donorId: string;
  status: DonorResponseStatus;
  phoneDisclosedAt: Date | null;
}

function assertOrgVerifiedAndActive(org: OrgStateRow | undefined): asserts org is OrgStateRow {
  if (!org) {
    throw new DonorResponseServiceError(404, ORG_NOT_FOUND_MESSAGE);
  }
  if (org.archivedAt) {
    throw new DonorResponseServiceError(403, ORG_ARCHIVED_MESSAGE, 'ORG_ARCHIVED');
  }
  if (!org.isVerified) {
    if (org.suspendedAt) {
      throw new DonorResponseServiceError(403, ORG_SUSPENDED_MESSAGE, 'ORG_SUSPENDED');
    }
    throw new DonorResponseServiceError(
      403,
      ORG_PENDING_MESSAGE,
      'ORG_PENDING_VERIFICATION'
    );
  }
}

/**
 * List cumulative donor response summary across all rounds and accepted donor
 * summaries for a blood request belonging to the caller's verified, non-archived org.
 *
 * - Summary counts (`alerted`, `accepted`, `declined`, `pending`) aggregate
 *   across all rounds for the request so `summary.accepted` always equals
 *   `accepted.length` and `pending = alerted - accepted - declined`.
 *
 * PRIVACY INVARIANT:
 * - Never returns donor userId, donorId, alertId, phone, email, coordinates,
 *   wilayaCode, or lastDonationDate.
 */
export async function listRequestDonorResponses(
  actor: OrgActorContext,
  requestId: string
): Promise<RequestDonorResponsesListDto> {
  const org = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgVerifiedAndActive(org ?? undefined);

  const request = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!request) {
    throw new DonorResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
  }

  if (request.organizationId !== actor.organizationId) {
    throw new DonorResponseServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
  }

  const [summaryRows, acceptedRows] = await Promise.all([
    prisma.$queryRaw<RawSummaryRow[]>`
      SELECT
        COUNT(ra."id")::int AS "alerted",
        COUNT(*) FILTER (WHERE dr."status" = 'ACCEPTED'::"DonorResponseStatus")::int AS "accepted",
        COUNT(*) FILTER (WHERE dr."status" = 'DECLINED'::"DonorResponseStatus")::int AS "declined"
      FROM "request_alerts" ra
      LEFT JOIN "donor_responses" dr
        ON dr."request_id" = ra."request_id"
        AND dr."donor_id" = ra."recipient_id"
      WHERE ra."request_id" = ${request.id}::uuid
        AND ra."recipient_type" = 'DONOR'::"RecipientType"
    `,
    prisma.$queryRaw<RawAcceptedDonorRow[]>`
      SELECT
        dr."id" AS "responseId",
        d."blood_type" AS "bloodType",
        ROUND(
          calculate_distance_km(
            d."lat",
            d."lng",
            o."lat",
            o."lng"
          )
        )::int AS "distanceKm",
        dr."responded_at" AS "respondedAt",
        (dr."phone_disclosed_at" IS NOT NULL) AS "phoneDisclosed",
        EXISTS (
          SELECT 1
          FROM "donations" don
          WHERE don."request_id" = dr."request_id"
            AND don."donor_id" = dr."donor_id"
        ) AS "donationConfirmed"
      FROM "donor_responses" dr
      INNER JOIN "donors" d
        ON d."user_id" = dr."donor_id"
      INNER JOIN "blood_requests" br
        ON br."id" = dr."request_id"
      INNER JOIN "organizations" o
        ON o."id" = br."organization_id"
      WHERE dr."request_id" = ${request.id}::uuid
        AND dr."status" = 'ACCEPTED'::"DonorResponseStatus"
      ORDER BY dr."responded_at" DESC, dr."id" ASC
    `,
  ]);

  const counts = summaryRows[0] ?? { alerted: 0, accepted: 0, declined: 0 };
  const alerted = Number(counts.alerted);
  const accepted = Number(counts.accepted);
  const declined = Number(counts.declined);
  const pending = Math.max(0, alerted - accepted - declined);

  return {
    summary: {
      alerted,
      accepted,
      declined,
      pending,
    },
    accepted: acceptedRows.map((row) => ({
      responseId: row.responseId,
      bloodType: row.bloodType,
      distanceKm: Number(row.distanceKm),
      respondedAt: new Date(row.respondedAt),
      phoneDisclosed: Boolean(row.phoneDisclosed),
      donationConfirmed: Boolean(row.donationConfirmed),
    })),
  };
}

/**
 * Disclose the phone number of an accepting donor to an authorized member of
 * the verified, non-archived requesting organization.
 *
 * UNIFIED LOCK ORDERING INVARIANT (DEADLOCK PREVENTION):
 *   1. `organizations` (`FOR UPDATE`)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. `donors` (`FOR SHARE OF d`)
 *   4. `donor_responses` (`FOR UPDATE`)
 *
 * SECURITY & PRIVACY INVARIANT:
 * - Returns 404 (never 403) if the request belongs to another org or the
 *   response does not belong to the specified request, preventing enumeration.
 * - Sets `phone_disclosed_at` with `COALESCE(..., SQL_UTC_NOW)` (first disclosure).
 * - Locking the requesting organization row (`organizations ... FOR UPDATE`)
 *   serializes concurrent disclosures by users belonging to that organization,
 *   preventing any race between counting recent disclosures and inserting the
 *   new `DONOR_PHONE_DISCLOSED` audit row.
 * - Enforces a DB-backed per-user limit (`DISCLOSURE_RATE_LIMIT_MAX_COUNT` per
 *   `DISCLOSURE_RATE_LIMIT_WINDOW_MINUTES`, per `actorUserId` — not per
 *   organization) inside the transaction.
 * - Logs `DONOR_PHONE_DISCLOSED` to `audit_logs` on every disclosure without
 *   storing the phone number itself, and never logs the phone number anywhere.
 */
export async function discloseDonorContact(
  actor: OrgActorContext,
  requestId: string,
  responseId: string
): Promise<DiscloseDonorContactResultDto> {
  const callerOrg = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgVerifiedAndActive(callerOrg ?? undefined);

  // Initial unlocked lookup strictly scoped to the caller's org + requestId
  // to obtain `donorId` before acquiring locks in canonical order.
  const responseLookup = await prisma.donorResponse.findFirst({
    where: {
      id: responseId,
      requestId,
      request: {
        organizationId: actor.organizationId,
      },
    },
    select: {
      id: true,
      donorId: true,
    },
  });

  if (!responseLookup) {
    throw new DonorResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
  }

  return prisma.$transaction(async (tx) => {
    // 1. Lock requesting organization first
    const lockedOrgs = await tx.$queryRaw<OrgStateRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;
    assertOrgVerifiedAndActive(lockedOrgs[0]);

    // 2. Lock blood request second
    const lockedRequests = await tx.$queryRaw<LockedRequestRow[]>`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "status"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
        AND "organization_id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    const lockedRequest = lockedRequests[0];
    if (!lockedRequest) {
      throw new DonorResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    if (lockedRequest.status !== RequestStatus.OPEN) {
      throw new DonorResponseServiceError(
        409,
        REQUEST_NOT_OPEN_MESSAGE,
        'REQUEST_NOT_OPEN'
      );
    }

    // 3. Lock donor row third (FOR SHARE prevents concurrent profile changes during disclosure)
    const lockedDonors = await tx.$queryRaw<LockedDonorContactRow[]>`
      SELECT
        d."user_id" AS "userId",
        u."role" AS "role",
        d."is_available" AS "isAvailable",
        d."phone" AS "phone"
      FROM "donors" d
      INNER JOIN "users" u
        ON u."id" = d."user_id"
      WHERE d."user_id" = ${responseLookup.donorId}::uuid
      FOR SHARE OF d
    `;

    const lockedDonor = lockedDonors[0];

    // 4. Lock donor_response row fourth
    const lockedResponses = await tx.$queryRaw<LockedDonorResponseRow[]>`
      SELECT
        "id",
        "request_id" AS "requestId",
        "donor_id" AS "donorId",
        "status",
        "phone_disclosed_at" AS "phoneDisclosedAt"
      FROM "donor_responses"
      WHERE "id" = ${responseId}::uuid
        AND "request_id" = ${lockedRequest.id}::uuid
      FOR UPDATE
    `;

    const lockedResponse = lockedResponses[0];
    if (!lockedResponse) {
      throw new DonorResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    if (lockedResponse.status !== DonorResponseStatus.ACCEPTED) {
      throw new DonorResponseServiceError(
        409,
        RESPONSE_NOT_ACCEPTED_MESSAGE,
        'RESPONSE_NOT_ACCEPTED'
      );
    }

    if (!lockedDonor || lockedDonor.role !== Role.DONOR || !lockedDonor.isAvailable) {
      throw new DonorResponseServiceError(
        409,
        DONOR_UNAVAILABLE_MESSAGE,
        'DONOR_UNAVAILABLE'
      );
    }

    // 5. Enforce DB-backed per-user disclosure limit (20 per 15 min in UTC)
    const limitRows = await tx.$queryRaw<Array<{ count: number }>>`
      SELECT COUNT(*)::int AS "count"
      FROM "audit_logs"
      WHERE "actor_user_id" = ${actor.userId}::uuid
        AND "action" = 'DONOR_PHONE_DISCLOSED'
        AND "created_at" >= (${SQL_UTC_NOW} - make_interval(mins => ${DISCLOSURE_RATE_LIMIT_WINDOW_MINUTES}::int))
    `;

    const recentDisclosures = Number(limitRows[0]?.count ?? 0);
    if (recentDisclosures >= DISCLOSURE_RATE_LIMIT_MAX_COUNT) {
      throw new DonorResponseServiceError(
        429,
        DISCLOSURE_RATE_LIMIT_MESSAGE,
        'DISCLOSURE_RATE_LIMIT_EXCEEDED'
      );
    }

    // 6. Set phone_disclosed_at only on first disclosure
    await tx.$executeRaw`
      UPDATE "donor_responses"
      SET "phone_disclosed_at" = COALESCE("phone_disclosed_at", ${SQL_UTC_NOW})
      WHERE "id" = ${lockedResponse.id}::uuid
    `;

    // 7. Record audit log on EVERY disclosure (never includes phone number)
    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId,
        entityName: 'donor_response',
        entityId: lockedResponse.id,
        action: 'DONOR_PHONE_DISCLOSED',
        newValues: {
          requestId: lockedRequest.id,
          responseId: lockedResponse.id,
          organizationId: actor.organizationId,
        },
      },
    });

    return {
      phone: lockedDonor.phone,
    };
  });
}

/**
 * Confirm an actual blood donation received from an accepting donor (Step 9).
 *
 * DEADLOCK-FREE LOCK ORDERING:
 *   1. `organizations` (`FOR UPDATE`)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. `donors` (`FOR UPDATE OF d`)
 *   4. `donor_responses` (`FOR UPDATE`)
 *
 * Atomically records `donations`, updates `donors.last_donation_date` to UTC today
 * (starting the 90-day medical interval), increments `blood_requests.units_confirmed`,
 * and transitions the request to `FULFILLED` (releasing leftover org offers/reservations)
 * once `unitsConfirmed === unitsNeeded`.
 */
export async function confirmDonorDonation(
  actor: OrgActorContext,
  requestId: string,
  responseId: string,
  units: number = 1
): Promise<ConfirmDonorDonationResultDto> {
  const orgPrecheck = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgVerifiedAndActive(orgPrecheck ?? undefined);

  return prisma.$transaction(async (tx) => {
    const lockedOrgs = await tx.$queryRaw<OrgStateRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    assertOrgVerifiedAndActive(lockedOrgs[0]);

    const lockedRequests = await tx.$queryRaw<
      Array<{
        id: string;
        organizationId: string;
        unitsNeeded: number;
        unitsConfirmed: number;
        status: RequestStatus;
      }>
    >`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "units_needed"::int AS "unitsNeeded",
        "units_confirmed"::int AS "unitsConfirmed",
        "status"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
      FOR UPDATE
    `;

    const lockedRequest = lockedRequests[0];
    if (!lockedRequest || lockedRequest.organizationId !== actor.organizationId) {
      throw new DonorResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
    }

    if (lockedRequest.status !== RequestStatus.OPEN) {
      throw new DonorResponseServiceError(
        409,
        'لم يعد طلب الدم مفتوحًا لتأكيد تبرعات إضافية.',
        'REQUEST_NOT_OPEN'
      );
    }

    const remainingNeeded = lockedRequest.unitsNeeded - lockedRequest.unitsConfirmed;
    if (units <= 0 || units > remainingNeeded) {
      throw new DonorResponseServiceError(
        409,
        `الكمية المدخلة (${units}) تتجاوز الوحدات المتبقية المطلوبة (${Math.max(0, remainingNeeded)}).`,
        'CONFIRM_EXCEEDS_REMAINING_UNITS'
      );
    }

    const responseLookup = await tx.donorResponse.findFirst({
      where: {
        id: responseId,
        requestId,
      },
      select: {
        id: true,
        donorId: true,
      },
    });

    if (!responseLookup) {
      throw new DonorResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    const lockedDonors = await tx.$queryRaw<
      Array<{ userId: string; role: Role }>
    >`
      SELECT
        d."user_id" AS "userId",
        u."role" AS "role"
      FROM "donors" d
      INNER JOIN "users" u
        ON u."id" = d."user_id"
      WHERE d."user_id" = ${responseLookup.donorId}::uuid
      FOR UPDATE OF d
    `;

    if (lockedDonors.length === 0 || lockedDonors[0].role !== Role.DONOR) {
      throw new DonorResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    const lockedResponses = await tx.$queryRaw<LockedDonorResponseRow[]>`
      SELECT
        "id",
        "request_id" AS "requestId",
        "donor_id" AS "donorId",
        "status",
        "phone_disclosed_at" AS "phoneDisclosedAt"
      FROM "donor_responses"
      WHERE "id" = ${responseId}::uuid
        AND "request_id" = ${requestId}::uuid
      FOR UPDATE
    `;

    const lockedResponse = lockedResponses[0];
    if (!lockedResponse) {
      throw new DonorResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    if (lockedResponse.status !== DonorResponseStatus.ACCEPTED) {
      throw new DonorResponseServiceError(
        409,
        'لا يمكن تأكيد التبرع إلا لاستجابة متبرع بحالة موافقة نشطة.',
        'RESPONSE_NOT_ACCEPTED'
      );
    }

    const existingDonation = await tx.donation.findFirst({
      where: {
        requestId: lockedRequest.id,
        donorId: lockedResponse.donorId,
      },
      select: { id: true },
    });

    if (existingDonation) {
      throw new DonorResponseServiceError(
        409,
        'تم تأكيد تبرع هذا المتبرع لهذا الطلب مسبقًا.',
        'DONATION_ALREADY_CONFIRMED'
      );
    }

    const insertedDonations = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO "donations" (
        "id",
        "donor_id",
        "organization_id",
        "request_id",
        "units",
        "donated_at",
        "confirmed_by"
      )
      VALUES (
        gen_random_uuid(),
        ${lockedResponse.donorId}::uuid,
        ${actor.organizationId}::uuid,
        ${lockedRequest.id}::uuid,
        ${units}::int,
        ${SQL_UTC_NOW},
        ${actor.userId}::uuid
      )
      RETURNING "id"
    `;

    await tx.$queryRaw`
      UPDATE "donors"
      SET "last_donation_date" = ${SQL_UTC_TODAY},
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "user_id" = ${lockedResponse.donorId}::uuid
    `;

    const newConfirmed = lockedRequest.unitsConfirmed + units;
    const nextRequestStatus =
      newConfirmed >= lockedRequest.unitsNeeded
        ? RequestStatus.FULFILLED
        : RequestStatus.OPEN;

    await tx.$queryRaw`
      UPDATE "blood_requests"
      SET "units_confirmed" = ${newConfirmed}::int,
          "status" = ${nextRequestStatus}::"RequestStatus",
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "id" = ${lockedRequest.id}::uuid
    `;

    if (nextRequestStatus === RequestStatus.FULFILLED) {
      await tx.$queryRaw`
        UPDATE "org_responses"
        SET "status" = 'CANCELLED'::"OrgResponseStatus",
            "updated_at" = ${SQL_UTC_NOW}
        WHERE "request_id" = ${lockedRequest.id}::uuid
          AND "status" IN ('OFFERED'::"OrgResponseStatus", 'RESERVED'::"OrgResponseStatus")
      `;
    }

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId,
        entityName: 'donation',
        entityId: insertedDonations[0].id,
        action: 'DONOR_DONATION_CONFIRMED',
        newValues: {
          requestId: lockedRequest.id,
          responseId: lockedResponse.id,
          units,
          unitsConfirmed: newConfirmed,
          requestStatus: nextRequestStatus,
        },
      },
    });

    if (nextRequestStatus === RequestStatus.FULFILLED) {
      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          entityName: 'blood_request',
          entityId: lockedRequest.id,
          action: 'BLOOD_REQUEST_FULFILLED',
          oldValues: { status: RequestStatus.OPEN, unitsConfirmed: lockedRequest.unitsConfirmed },
          newValues: { status: RequestStatus.FULFILLED, unitsConfirmed: newConfirmed },
        },
      });
    }

    return {
      donationId: insertedDonations[0].id,
      requestId: lockedRequest.id,
      responseId: lockedResponse.id,
      units,
      unitsConfirmed: newConfirmed,
      unitsNeeded: lockedRequest.unitsNeeded,
      requestStatus: nextRequestStatus,
    };
  });
}
