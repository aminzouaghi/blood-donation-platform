import {
  BloodType,
  OrganizationType,
  OrgResponseStatus,
  RequestStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import { getCompatibleDonorBloodTypes } from '../lib/bloodCompatibility.js';
import { OrgActorContext } from './bloodRequest.service.js';

/**
 * PLATFORM ASSUMPTION ONLY (NOT A CERTIFIED MEDICAL REFERENCE):
 * Decision 4: Temporary reservation duration (minutes) held by a requesting
 * organization when reserving an offered batch from a supplying organization.
 */
export const ORG_RESERVATION_DURATION_MINUTES = 60;

const ORG_NOT_FOUND_MESSAGE = 'لم يتم العثور على المؤسسة الصحية.';
const ORG_ARCHIVED_MESSAGE =
  'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.';
const ORG_PENDING_MESSAGE =
  'المؤسسة قيد التدقيق الإداري ولم يتم اعتمادها بعد. لا يمكن تنفيذ هذا الإجراء قبل التوثيق.';
const ORG_SUSPENDED_MESSAGE =
  'تم تعليق توثيق هذه المؤسسة. لا يمكن الوصول إلى عروض المؤسسات أو حجزها أثناء التعليق.';
const REQUEST_NOT_FOUND_MESSAGE = 'لم يتم العثور على طلب الدم المطلوب.';
const REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE =
  'ليس لديك الصلاحية للوصول إلى طلب يخص مؤسسة أخرى.';
const RESPONSE_NOT_FOUND_MESSAGE =
  'لم يتم العثور على عرض المؤسسة المطلوب لهذا الطلب.';
const REQUEST_NOT_OPEN_MESSAGE =
  'لا يمكن حجز عرض مؤسسة لأن طلب الدم لم يعد مفتوحًا.';

export class OrgResponseServiceError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'OrgResponseServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface RequestOrgResponsesSummaryDto {
  alerted: number;
  offered: number;
  reserved: number;
  confirmed: number;
  rejected: number;
  cancelled: number;
  expired: number;
  pending: number;
  unitsReservedActive: number;
}

export interface OrgResponseListItemDto {
  responseId: string;
  organizationName: string;
  organizationType: OrganizationType;
  wilayaCode: number;
  phone: string;
  distanceKm: number;
  bloodType: BloodType;
  unitsOffered: number;
  status: OrgResponseStatus;
  isExpired: boolean;
  reservedAt: Date | null;
  expiresAt: Date | null;
  confirmedAt: Date | null;
  updatedAt: Date;
}

export interface RequestOrgResponsesListDto {
  summary: RequestOrgResponsesSummaryDto;
  responses: OrgResponseListItemDto[];
}

export interface ReserveOrgOfferResultDto {
  response: OrgResponseListItemDto;
}

export type ReceiptDisposition = 'DIRECT_USE' | 'ADD_TO_STOCK';

export interface ConfirmOrgOfferResultDto {
  response: OrgResponseListItemDto;
  unitsConfirmed: number;
  unitsNeeded: number;
  requestStatus: RequestStatus;
  disposition: ReceiptDisposition;
}

interface OrgLifecycleRow {
  id: string;
  isVerified: boolean;
  suspendedAt: Date | null;
  archivedAt: Date | null;
}

interface RawSummaryRow {
  alerted: number;
  offered: number;
  reserved: number;
  confirmed: number;
  rejected: number;
  cancelled: number;
  expired: number;
  unitsReservedActive: number;
}

interface RawOrgResponseListRow {
  responseId: string;
  organizationName: string;
  organizationType: OrganizationType;
  wilayaCode: number;
  phone: string;
  distanceKm: number;
  bloodType: BloodType;
  unitsOffered: number;
  status: OrgResponseStatus;
  isExpired: boolean;
  reservedAt: Date | null;
  expiresAt: Date | null;
  confirmedAt: Date | null;
  updatedAt: Date;
}

interface LockedRequestRow {
  id: string;
  organizationId: string;
  bloodType: BloodType;
  unitsNeeded: number;
  unitsConfirmed: number;
  compatibilityMode: 'COMPATIBLE' | 'EXACT';
  status: RequestStatus;
}

interface LockedOrgResponseRow {
  id: string;
  requestId: string;
  organizationId: string;
  bloodType: BloodType;
  unitsOffered: number;
  status: OrgResponseStatus;
  reservedAt: Date | null;
  expiresAt: Date | null;
}

function assertOrgVerifiedAndActive(
  org: OrgLifecycleRow | undefined
): asserts org is OrgLifecycleRow {
  if (!org) {
    throw new OrgResponseServiceError(404, ORG_NOT_FOUND_MESSAGE);
  }
  if (org.archivedAt) {
    throw new OrgResponseServiceError(403, ORG_ARCHIVED_MESSAGE, 'ORG_ARCHIVED');
  }
  if (!org.isVerified) {
    if (org.suspendedAt) {
      throw new OrgResponseServiceError(403, ORG_SUSPENDED_MESSAGE, 'ORG_SUSPENDED');
    }
    throw new OrgResponseServiceError(
      403,
      ORG_PENDING_MESSAGE,
      'ORG_PENDING_VERIFICATION'
    );
  }
}

/**
 * List cumulative organization alert & response summary plus actionable
 * organization offers/reservations for a blood request owned by the caller's
 * verified, non-archived organization.
 */
export async function listRequestOrgResponses(
  actor: OrgActorContext,
  requestId: string
): Promise<RequestOrgResponsesListDto> {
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
      bloodType: true,
    },
  });

  if (!request) {
    throw new OrgResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
  }

  if (request.organizationId !== actor.organizationId) {
    throw new OrgResponseServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
  }

  const [summaryRows, responseRows] = await Promise.all([
    prisma.$queryRaw<RawSummaryRow[]>`
      SELECT
        (
          SELECT COUNT(*)::int
          FROM "request_alerts" ra
          WHERE ra."request_id" = ${requestId}::uuid
            AND ra."recipient_type" = 'ORGANIZATION'::"RecipientType"
        ) AS "alerted",
        COUNT(*) FILTER (WHERE r."status" = 'OFFERED'::"OrgResponseStatus")::int AS "offered",
        COUNT(*) FILTER (WHERE r."status" = 'RESERVED'::"OrgResponseStatus")::int AS "reserved",
        COUNT(*) FILTER (WHERE r."status" = 'CONFIRMED'::"OrgResponseStatus")::int AS "confirmed",
        COUNT(*) FILTER (WHERE r."status" = 'REJECTED'::"OrgResponseStatus")::int AS "rejected",
        COUNT(*) FILTER (WHERE r."status" = 'CANCELLED'::"OrgResponseStatus")::int AS "cancelled",
        COUNT(*) FILTER (WHERE r."status" = 'EXPIRED'::"OrgResponseStatus")::int AS "expired",
        COALESCE(
          SUM(r."units_offered") FILTER (
            WHERE r."status" = 'RESERVED'::"OrgResponseStatus"
              AND r."expires_at" > ${SQL_UTC_NOW}
          ),
          0
        )::int AS "unitsReservedActive"
      FROM "org_responses" r
      WHERE r."request_id" = ${requestId}::uuid
    `,
    prisma.$queryRaw<RawOrgResponseListRow[]>`
      SELECT
        r."id" AS "responseId",
        sup."name" AS "organizationName",
        sup."type" AS "organizationType",
        sup."wilaya_code" AS "wilayaCode",
        sup."phone" AS "phone",
        ROUND(
          calculate_distance_km(
            req_org."lat",
            req_org."lng",
            sup."lat",
            sup."lng"
          )
        )::int AS "distanceKm",
        r."blood_type" AS "bloodType",
        r."units_offered"::int AS "unitsOffered",
        r."status" AS "status",
        (
          r."status" = 'EXPIRED'::"OrgResponseStatus"
          OR (
            r."status" = 'RESERVED'::"OrgResponseStatus"
            AND (r."expires_at" IS NULL OR r."expires_at" <= ${SQL_UTC_NOW})
          )
        ) AS "isExpired",
        r."reserved_at" AS "reservedAt",
        r."expires_at" AS "expiresAt",
        r."confirmed_at" AS "confirmedAt",
        r."updated_at" AS "updatedAt"
      FROM "org_responses" r
      INNER JOIN "organizations" sup
        ON sup."id" = r."organization_id"
      INNER JOIN "blood_requests" br
        ON br."id" = r."request_id"
      INNER JOIN "organizations" req_org
        ON req_org."id" = br."organization_id"
      WHERE r."request_id" = ${requestId}::uuid
        AND r."status" <> 'REJECTED'::"OrgResponseStatus"
      ORDER BY
        CASE r."status"
          WHEN 'RESERVED'::"OrgResponseStatus" THEN 0
          WHEN 'OFFERED'::"OrgResponseStatus" THEN 1
          WHEN 'CONFIRMED'::"OrgResponseStatus" THEN 2
          ELSE 3
        END ASC,
        "distanceKm" ASC,
        (r."blood_type" = ${request.bloodType}::"BloodType") DESC,
        r."updated_at" DESC
    `,
  ]);

  const rawSummary = summaryRows[0];
  const alerted = Number(rawSummary?.alerted ?? 0);
  const offered = Number(rawSummary?.offered ?? 0);
  const reserved = Number(rawSummary?.reserved ?? 0);
  const confirmed = Number(rawSummary?.confirmed ?? 0);
  const rejected = Number(rawSummary?.rejected ?? 0);
  const cancelled = Number(rawSummary?.cancelled ?? 0);
  const expired = Number(rawSummary?.expired ?? 0);
  const pending = Math.max(
    0,
    alerted - (offered + reserved + confirmed + rejected + cancelled + expired)
  );

  return {
    summary: {
      alerted,
      offered,
      reserved,
      confirmed,
      rejected,
      cancelled,
      expired,
      pending,
      unitsReservedActive: Number(rawSummary?.unitsReservedActive ?? 0),
    },
    responses: responseRows.map((row) => ({
      responseId: row.responseId,
      organizationName: row.organizationName,
      organizationType: row.organizationType,
      wilayaCode: Number(row.wilayaCode),
      phone: row.phone,
      distanceKm: Number(row.distanceKm),
      bloodType: row.bloodType,
      unitsOffered: Number(row.unitsOffered),
      status: row.status,
      isExpired: Boolean(row.isExpired),
      reservedAt: row.reservedAt ? new Date(row.reservedAt) : null,
      expiresAt: row.expiresAt ? new Date(row.expiresAt) : null,
      confirmedAt: row.confirmedAt ? new Date(row.confirmedAt) : null,
      updatedAt: new Date(row.updatedAt),
    })),
  };
}

/**
 * Reserve an OFFERED organization batch for 60 minutes (Decision 4).
 *
 * DEADLOCK-FREE LOCK ORDERING:
 *   1. `organizations` (`ORDER BY id ASC FOR UPDATE` on requesting & supplying orgs)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. `org_responses` (`FOR UPDATE`)
 *   4. `blood_stock` (`FOR UPDATE` on `(supplierOrgId, offeredBloodType)`)
 *
 * Note: Step 1 & Step 2 serialize against `respondToOrgAlert` for the same
 * `(requestId, supplierOrgId)`, and `stock.controller.ts` never touches
 * `organizations`, `blood_requests`, or `org_responses`, preventing deadlocks.
 */
export async function reserveOrgOffer(
  actor: OrgActorContext,
  requestId: string,
  responseId: string
): Promise<ReserveOrgOfferResultDto> {
  const actorOrg = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgVerifiedAndActive(actorOrg ?? undefined);

  const requestLookup = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!requestLookup) {
    throw new OrgResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
  }

  if (requestLookup.organizationId !== actor.organizationId) {
    throw new OrgResponseServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
  }

  const responseLookup = await prisma.orgResponse.findFirst({
    where: {
      id: responseId,
      requestId,
    },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!responseLookup) {
    throw new OrgResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
  }

  const orgIdsToLock = [actor.organizationId, responseLookup.organizationId].sort();

  return prisma.$transaction(async (tx) => {
    // 1. Lock both organizations in deterministic UUID ascending order
    const lockedOrgs = await tx.$queryRaw<OrgLifecycleRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ANY(${orgIdsToLock}::uuid[])
      ORDER BY "id" ASC
      FOR UPDATE
    `;

    const lockedRequestingOrg = lockedOrgs.find((o) => o.id === actor.organizationId);
    const lockedSupplierOrg = lockedOrgs.find(
      (o) => o.id === responseLookup.organizationId
    );

    assertOrgVerifiedAndActive(lockedRequestingOrg);

    // 2. Lock blood request second
    const lockedRequests = await tx.$queryRaw<LockedRequestRow[]>`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_needed" AS "unitsNeeded",
        "units_confirmed" AS "unitsConfirmed",
        "compatibility_mode" AS "compatibilityMode",
        "status"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
        AND "organization_id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    if (lockedRequests.length === 0) {
      throw new OrgResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
    }

    const lockedRequest = lockedRequests[0];

    if (lockedRequest.status !== RequestStatus.OPEN) {
      throw new OrgResponseServiceError(
        409,
        REQUEST_NOT_OPEN_MESSAGE,
        'REQUEST_NOT_OPEN'
      );
    }

    if (
      !lockedSupplierOrg ||
      !lockedSupplierOrg.isVerified ||
      lockedSupplierOrg.archivedAt !== null
    ) {
      throw new OrgResponseServiceError(
        409,
        'المؤسسة العارضة غير مؤهلة حاليًا لحجز وحداتها.',
        'SUPPLIER_ORG_INELIGIBLE'
      );
    }

    // 3. Lock target org_response row
    const lockedResponses = await tx.$queryRaw<LockedOrgResponseRow[]>`
      SELECT
        "id",
        "request_id" AS "requestId",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_offered" AS "unitsOffered",
        "status",
        "reserved_at" AS "reservedAt",
        "expires_at" AS "expiresAt"
      FROM "org_responses"
      WHERE "id" = ${responseId}::uuid
        AND "request_id" = ${requestId}::uuid
      FOR UPDATE
    `;

    const lockedResponse = lockedResponses[0];
    if (!lockedResponse) {
      throw new OrgResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    if (lockedResponse.status === OrgResponseStatus.RESERVED) {
      const utcCheck = await tx.$queryRaw<Array<{ isActive: boolean }>>`
        SELECT (${lockedResponse.expiresAt}::timestamp > ${SQL_UTC_NOW}) AS "isActive"
      `;
      if (utcCheck[0]?.isActive) {
        throw new OrgResponseServiceError(
          409,
          'هذا العرض محجوز بالفعل.',
          'ORG_RESPONSE_ALREADY_RESERVED'
        );
      }
      throw new OrgResponseServiceError(
        409,
        'انتهت صلاحية هذا الحجز أو لم يعد عرضًا نشطًا.',
        'ORG_RESPONSE_NOT_OFFERED'
      );
    }

    if (lockedResponse.status !== OrgResponseStatus.OFFERED) {
      throw new OrgResponseServiceError(
        409,
        'لا يمكن حجز هذا العرض لأن حالته الحالية لم تعد عرضًا نشطًا.',
        'ORG_RESPONSE_NOT_OFFERED'
      );
    }

    const compatibleTypes = getCompatibleDonorBloodTypes(
      lockedRequest.bloodType,
      lockedRequest.compatibilityMode
    );
    if (!compatibleTypes.includes(lockedResponse.bloodType)) {
      throw new OrgResponseServiceError(
        409,
        'فصيلة الدم في هذا العرض غير متوافقة مع متطلبات الطلب.',
        'ORG_BLOOD_TYPE_INCOMPATIBLE'
      );
    }

    // Check remaining request capacity against confirmed + active unexpired reservations
    const activeReqReservedRows = await tx.$queryRaw<Array<{ reservedUnits: number }>>`
      SELECT COALESCE(SUM("units_offered"), 0)::int AS "reservedUnits"
      FROM "org_responses"
      WHERE "request_id" = ${lockedRequest.id}::uuid
        AND "status" = 'RESERVED'::"OrgResponseStatus"
        AND "expires_at" > ${SQL_UTC_NOW}
    `;
    const activeReqReserved = Number(activeReqReservedRows[0]?.reservedUnits ?? 0);
    const remainingCapacity =
      lockedRequest.unitsNeeded - lockedRequest.unitsConfirmed - activeReqReserved;

    if (lockedResponse.unitsOffered > remainingCapacity) {
      throw new OrgResponseServiceError(
        409,
        `لا يمكن حجز ${lockedResponse.unitsOffered} وحدة لأن المتبقي القابل للحجز من الطلب هو ${Math.max(0, remainingCapacity)} وحدة.`,
        'RESERVATION_EXCEEDS_REQUEST_NEED'
      );
    }

    // 4. Lock supplier's blood_stock row for the offered blood type
    const lockedStockRows = await tx.$queryRaw<Array<{ unitsAvailable: number }>>`
      SELECT "units_available"::int AS "unitsAvailable"
      FROM "blood_stock"
      WHERE "organization_id" = ${lockedResponse.organizationId}::uuid
        AND "blood_type" = ${lockedResponse.bloodType}::"BloodType"
      FOR UPDATE
    `;

    const stockUnits = lockedStockRows[0]?.unitsAvailable ?? 0;

    const activeSupplierReservedRows = await tx.$queryRaw<Array<{ reservedUnits: number }>>`
      SELECT COALESCE(SUM("units_offered"), 0)::int AS "reservedUnits"
      FROM "org_responses"
      WHERE "organization_id" = ${lockedResponse.organizationId}::uuid
        AND "blood_type" = ${lockedResponse.bloodType}::"BloodType"
        AND "status" = 'RESERVED'::"OrgResponseStatus"
        AND "expires_at" > ${SQL_UTC_NOW}
    `;
    const activeSupplierReserved = Number(
      activeSupplierReservedRows[0]?.reservedUnits ?? 0
    );
    const netAvailable = Math.max(0, stockUnits - activeSupplierReserved);

    if (lockedResponse.unitsOffered > netAvailable) {
      throw new OrgResponseServiceError(
        409,
        `الرصيد الصافي المتاح لدى المؤسسة العارضة (${netAvailable}) لم يعد يكفي لحجز ${lockedResponse.unitsOffered} وحدة.`,
        'INSUFFICIENT_NET_STOCK'
      );
    }

    const updatedRows = await tx.$queryRaw<Array<{
      id: string;
      status: OrgResponseStatus;
      reservedAt: Date;
      expiresAt: Date;
      confirmedAt: Date | null;
      updatedAt: Date;
    }>>`
      UPDATE "org_responses"
      SET "status" = 'RESERVED'::"OrgResponseStatus",
          "reserved_at" = ${SQL_UTC_NOW},
          "expires_at" = (${SQL_UTC_NOW} + make_interval(mins => ${ORG_RESERVATION_DURATION_MINUTES}::int)),
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "id" = ${lockedResponse.id}::uuid
        AND "status" = 'OFFERED'::"OrgResponseStatus"
      RETURNING
        "id",
        "status",
        "reserved_at" AS "reservedAt",
        "expires_at" AS "expiresAt",
        "confirmed_at" AS "confirmedAt",
        "updated_at" AS "updatedAt"
    `;

    if (updatedRows.length === 0) {
      throw new OrgResponseServiceError(
        409,
        'تعذر حجز العرض لأن حالته تغيرت أثناء العملية.',
        'ORG_RESPONSE_NOT_OFFERED'
      );
    }

    const updated = updatedRows[0];

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId,
        entityName: 'org_response',
        entityId: updated.id,
        action: 'ORG_OFFER_RESERVED',
        oldValues: {
          status: OrgResponseStatus.OFFERED,
        },
        newValues: {
          status: OrgResponseStatus.RESERVED,
          requestId: lockedRequest.id,
          supplierOrganizationId: lockedResponse.organizationId,
          bloodType: lockedResponse.bloodType,
          unitsOffered: lockedResponse.unitsOffered,
          reservedAt: updated.reservedAt,
          expiresAt: updated.expiresAt,
        },
      },
    });

    const itemRows = await tx.$queryRaw<RawOrgResponseListRow[]>`
      SELECT
        r."id" AS "responseId",
        sup."name" AS "organizationName",
        sup."type" AS "organizationType",
        sup."wilaya_code" AS "wilayaCode",
        sup."phone" AS "phone",
        ROUND(
          calculate_distance_km(
            req_org."lat",
            req_org."lng",
            sup."lat",
            sup."lng"
          )
        )::int AS "distanceKm",
        r."blood_type" AS "bloodType",
        r."units_offered"::int AS "unitsOffered",
        r."status" AS "status",
        FALSE AS "isExpired",
        r."reserved_at" AS "reservedAt",
        r."expires_at" AS "expiresAt",
        r."confirmed_at" AS "confirmedAt",
        r."updated_at" AS "updatedAt"
      FROM "org_responses" r
      INNER JOIN "organizations" sup
        ON sup."id" = r."organization_id"
      INNER JOIN "blood_requests" br
        ON br."id" = r."request_id"
      INNER JOIN "organizations" req_org
        ON req_org."id" = br."organization_id"
      WHERE r."id" = ${updated.id}::uuid
    `;

    const row = itemRows[0];
    return {
      response: {
        responseId: row.responseId,
        organizationName: row.organizationName,
        organizationType: row.organizationType,
        wilayaCode: Number(row.wilayaCode),
        phone: row.phone,
        distanceKm: Number(row.distanceKm),
        bloodType: row.bloodType,
        unitsOffered: Number(row.unitsOffered),
        status: row.status,
        isExpired: Boolean(row.isExpired),
        reservedAt: row.reservedAt ? new Date(row.reservedAt) : null,
        expiresAt: row.expiresAt ? new Date(row.expiresAt) : null,
        confirmedAt: row.confirmedAt ? new Date(row.confirmedAt) : null,
        updatedAt: new Date(row.updatedAt),
      },
    };
  });
}

/**
 * Confirm actual physical receipt of a RESERVED organization batch (Step 9).
 *
 * DEADLOCK-FREE LOCK ORDERING:
 *   1. `organizations` (`ORDER BY id ASC FOR UPDATE`)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. `org_responses` (`FOR UPDATE`)
 *   4. `blood_stock` (`FOR UPDATE` + atomic decrement `units_available >= units_offered`)
 *
 * Transitions `org_responses.status` to `CONFIRMED`, sets `confirmed_at`, atomically
 * decrements the supplying org's `blood_stock`, increments `blood_requests.units_confirmed`,
 * and marks the request `FULFILLED` (releasing leftover offers/reservations) when fulfilled.
 */
export async function confirmOrgOfferReceipt(
  actor: OrgActorContext,
  requestId: string,
  responseId: string,
  disposition: ReceiptDisposition = 'DIRECT_USE'
): Promise<ConfirmOrgOfferResultDto> {
  const actorOrg = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgVerifiedAndActive(actorOrg ?? undefined);

  const requestLookup = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!requestLookup) {
    throw new OrgResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
  }

  if (requestLookup.organizationId !== actor.organizationId) {
    throw new OrgResponseServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
  }

  const responseLookup = await prisma.orgResponse.findFirst({
    where: {
      id: responseId,
      requestId,
    },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!responseLookup) {
    throw new OrgResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
  }

  const orgIdsToLock = [actor.organizationId, responseLookup.organizationId].sort();

  return prisma.$transaction(async (tx) => {
    const lockedOrgs = await tx.$queryRaw<OrgLifecycleRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ANY(${orgIdsToLock}::uuid[])
      ORDER BY "id" ASC
      FOR UPDATE
    `;

    const lockedRequestingOrg = lockedOrgs.find((o) => o.id === actor.organizationId);
    const lockedSupplierOrg = lockedOrgs.find(
      (o) => o.id === responseLookup.organizationId
    );

    assertOrgVerifiedAndActive(lockedRequestingOrg);

    const lockedRequests = await tx.$queryRaw<LockedRequestRow[]>`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_needed" AS "unitsNeeded",
        "units_confirmed" AS "unitsConfirmed",
        "compatibility_mode" AS "compatibilityMode",
        "status"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
        AND "organization_id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    const lockedRequest = lockedRequests[0];
    if (!lockedRequest) {
      throw new OrgResponseServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
    }

    if (lockedRequest.status !== RequestStatus.OPEN) {
      throw new OrgResponseServiceError(
        409,
        'لم يعد طلب الدم مفتوحًا لتأكيد استلام الوحدات.',
        'REQUEST_NOT_OPEN'
      );
    }

    if (
      !lockedSupplierOrg ||
      !lockedSupplierOrg.isVerified ||
      lockedSupplierOrg.archivedAt !== null
    ) {
      throw new OrgResponseServiceError(
        409,
        'المؤسسة العارضة غير مؤهلة حاليًا لإتمام التأكيد.',
        'SUPPLIER_ORG_INELIGIBLE'
      );
    }

    const lockedResponses = await tx.$queryRaw<LockedOrgResponseRow[]>`
      SELECT
        "id",
        "request_id" AS "requestId",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_offered"::int AS "unitsOffered",
        "status",
        "reserved_at" AS "reservedAt",
        "expires_at" AS "expiresAt"
      FROM "org_responses"
      WHERE "id" = ${responseId}::uuid
        AND "request_id" = ${requestId}::uuid
      FOR UPDATE
    `;

    const lockedResponse = lockedResponses[0];
    if (!lockedResponse) {
      throw new OrgResponseServiceError(404, RESPONSE_NOT_FOUND_MESSAGE);
    }

    if (lockedResponse.status === OrgResponseStatus.CONFIRMED) {
      throw new OrgResponseServiceError(
        409,
        'تم تأكيد استلام هذا العرض مسبقًا.',
        'ORG_RESPONSE_ALREADY_CONFIRMED'
      );
    }

    if (lockedResponse.status !== OrgResponseStatus.RESERVED) {
      throw new OrgResponseServiceError(
        409,
        'لا يمكن تأكيد الاستلام إلا لعرض محجوز حاليًا.',
        'ORG_RESPONSE_NOT_RESERVED'
      );
    }

    const utcCheck = await tx.$queryRaw<Array<{ isActive: boolean }>>`
      SELECT (${lockedResponse.expiresAt} IS NOT NULL AND ${lockedResponse.expiresAt}::timestamp > ${SQL_UTC_NOW}) AS "isActive"
    `;
    if (!utcCheck[0]?.isActive) {
      throw new OrgResponseServiceError(
        409,
        'انتهت صلاحية هذا الحجز المؤقت ولم يعد بالإمكان تأكيده.',
        'ORG_RESERVATION_EXPIRED'
      );
    }

    const remainingNeeded = lockedRequest.unitsNeeded - lockedRequest.unitsConfirmed;
    if (lockedResponse.unitsOffered > remainingNeeded) {
      throw new OrgResponseServiceError(
        409,
        `الكمية في هذا الحجز (${lockedResponse.unitsOffered}) تتجاوز المتبقي المطلوب (${Math.max(0, remainingNeeded)}).`,
        'CONFIRM_EXCEEDS_REMAINING_UNITS'
      );
    }

    // Atomic decrement of supplier stock
    const decrementedRows = await tx.$queryRaw<Array<{ unitsAvailable: number }>>`
      UPDATE "blood_stock"
      SET "units_available" = "units_available" - ${lockedResponse.unitsOffered}::int,
          "last_updated_by_user_id" = ${actor.userId}::uuid,
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "organization_id" = ${lockedResponse.organizationId}::uuid
        AND "blood_type" = ${lockedResponse.bloodType}::"BloodType"
        AND "units_available" >= ${lockedResponse.unitsOffered}::int
      RETURNING "units_available"::int AS "unitsAvailable"
    `;

    if (decrementedRows.length === 0) {
      throw new OrgResponseServiceError(
        409,
        'الرصيد الفعلي لدى المؤسسة العارضة لم يعد كافيًا لإتمام الاقتطاع.',
        'INSUFFICIENT_STOCK'
      );
    }

    const newSupplierUnits = Number(decrementedRows[0].unitsAvailable);

    // Optional atomic increment of receiving organization's stock when storing
    let newReceiverUnits: number | null = null;
    if (disposition === 'ADD_TO_STOCK') {
      const incrementedRows = await tx.$queryRaw<Array<{ unitsAvailable: number }>>`
        INSERT INTO "blood_stock" (
          "id",
          "organization_id",
          "blood_type",
          "units_available",
          "last_updated_by_user_id",
          "updated_at"
        )
        VALUES (
          gen_random_uuid(),
          ${actor.organizationId}::uuid,
          ${lockedResponse.bloodType}::"BloodType",
          ${lockedResponse.unitsOffered}::int,
          ${actor.userId}::uuid,
          ${SQL_UTC_NOW}
        )
        ON CONFLICT ("organization_id", "blood_type")
        DO UPDATE SET
          "units_available" = "blood_stock"."units_available" + EXCLUDED."units_available",
          "last_updated_by_user_id" = EXCLUDED."last_updated_by_user_id",
          "updated_at" = ${SQL_UTC_NOW}
        RETURNING "units_available"::int AS "unitsAvailable"
      `;
      newReceiverUnits = Number(incrementedRows[0].unitsAvailable);
    }

    const updatedResponseRows = await tx.$queryRaw<
      Array<{
        id: string;
        confirmedAt: Date;
        updatedAt: Date;
      }>
    >`
      UPDATE "org_responses"
      SET "status" = 'CONFIRMED'::"OrgResponseStatus",
          "confirmed_at" = ${SQL_UTC_NOW},
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "id" = ${lockedResponse.id}::uuid
        AND "status" = 'RESERVED'::"OrgResponseStatus"
      RETURNING
        "id",
        "confirmed_at" AS "confirmedAt",
        "updated_at" AS "updatedAt"
    `;

    if (updatedResponseRows.length === 0) {
      throw new OrgResponseServiceError(
        409,
        'تعذر تأكيد الاستلام لأن حالة الحجز تغيرت أثناء العملية.',
        'ORG_RESPONSE_NOT_RESERVED'
      );
    }

    const newConfirmed = lockedRequest.unitsConfirmed + lockedResponse.unitsOffered;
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
          AND "id" <> ${lockedResponse.id}::uuid
          AND "status" IN ('OFFERED'::"OrgResponseStatus", 'RESERVED'::"OrgResponseStatus")
      `;
    }

    const auditLogs: Array<{
      actorUserId: string;
      entityName: string;
      entityId: string;
      action: string;
      oldValues: any;
      newValues: any;
    }> = [
      {
        actorUserId: actor.userId,
        entityName: 'blood_stock',
        entityId: lockedResponse.organizationId,
        action: 'STOCK_DECREMENTED',
        oldValues: {
          bloodType: lockedResponse.bloodType,
          unitsAvailable: newSupplierUnits + lockedResponse.unitsOffered,
        },
        newValues: {
          bloodType: lockedResponse.bloodType,
          unitsAvailable: newSupplierUnits,
          delta: -lockedResponse.unitsOffered,
          reason: `تأكيد استلام لوحدات طلب الدم ${lockedRequest.id}`,
        },
      },
      {
        actorUserId: actor.userId,
        entityName: 'org_response',
        entityId: lockedResponse.id,
        action: 'ORG_OFFER_CONFIRMED',
        oldValues: { status: OrgResponseStatus.RESERVED },
        newValues: {
          status: OrgResponseStatus.CONFIRMED,
          requestId: lockedRequest.id,
          supplierOrganizationId: lockedResponse.organizationId,
          bloodType: lockedResponse.bloodType,
          unitsOffered: lockedResponse.unitsOffered,
          unitsConfirmed: newConfirmed,
          requestStatus: nextRequestStatus,
          disposition,
        },
      },
    ];

    if (disposition === 'ADD_TO_STOCK' && newReceiverUnits !== null) {
      auditLogs.push({
        actorUserId: actor.userId,
        entityName: 'blood_stock',
        entityId: actor.organizationId,
        action: 'STOCK_INCREMENTED',
        oldValues: {
          bloodType: lockedResponse.bloodType,
          unitsAvailable: newReceiverUnits - lockedResponse.unitsOffered,
        },
        newValues: {
          bloodType: lockedResponse.bloodType,
          unitsAvailable: newReceiverUnits,
          delta: lockedResponse.unitsOffered,
          reason: `إضافة وحدات مستلمة من طلب الدم ${lockedRequest.id} إلى المخزون`,
        },
      });
    }

    await tx.auditLog.createMany({
      data: auditLogs,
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

    const itemRows = await tx.$queryRaw<RawOrgResponseListRow[]>`
      SELECT
        r."id" AS "responseId",
        sup."name" AS "organizationName",
        sup."type" AS "organizationType",
        sup."wilaya_code" AS "wilayaCode",
        sup."phone" AS "phone",
        ROUND(
          calculate_distance_km(
            req_org."lat",
            req_org."lng",
            sup."lat",
            sup."lng"
          )
        )::int AS "distanceKm",
        r."blood_type" AS "bloodType",
        r."units_offered"::int AS "unitsOffered",
        r."status" AS "status",
        FALSE AS "isExpired",
        r."reserved_at" AS "reservedAt",
        r."expires_at" AS "expiresAt",
        r."confirmed_at" AS "confirmedAt",
        r."updated_at" AS "updatedAt"
      FROM "org_responses" r
      INNER JOIN "organizations" sup
        ON sup."id" = r."organization_id"
      INNER JOIN "blood_requests" br
        ON br."id" = r."request_id"
      INNER JOIN "organizations" req_org
        ON req_org."id" = br."organization_id"
      WHERE r."id" = ${lockedResponse.id}::uuid
    `;

    const r = itemRows[0];
    return {
      response: {
        responseId: r.responseId,
        organizationName: r.organizationName,
        organizationType: r.organizationType,
        wilayaCode: Number(r.wilayaCode),
        phone: r.phone,
        distanceKm: Number(r.distanceKm),
        bloodType: r.bloodType,
        unitsOffered: Number(r.unitsOffered),
        status: r.status,
        isExpired: Boolean(r.isExpired),
        reservedAt: r.reservedAt ? new Date(r.reservedAt) : null,
        expiresAt: r.expiresAt ? new Date(r.expiresAt) : null,
        confirmedAt: r.confirmedAt ? new Date(r.confirmedAt) : null,
        updatedAt: new Date(r.updatedAt),
      },
      unitsConfirmed: newConfirmed,
      unitsNeeded: lockedRequest.unitsNeeded,
      requestStatus: nextRequestStatus,
      disposition,
    };
  });
}
