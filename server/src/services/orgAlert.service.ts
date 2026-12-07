import {
  BloodType,
  CompatibilityMode,
  OrganizationType,
  OrgResponseStatus,
  RecipientType,
  RequestStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import {
  getCompatibleDonorBloodTypes,
  isExactBloodTypeMatch,
} from '../lib/bloodCompatibility.js';
import { CANCELLED_ALERT_VISIBILITY_DAYS } from './donorAlert.service.js';

export const ORG_ALERTS_LIST_LIMIT = 50;

const ORG_NOT_FOUND_MESSAGE = 'لم يتم العثور على المؤسسة الصحية.';
const ORG_ARCHIVED_MESSAGE =
  'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.';
const ORG_PENDING_MESSAGE =
  'المؤسسة قيد التدقيق الإداري ولم يتم اعتمادها بعد. لا يمكن الوصول إلى تنبيهات المؤسسات قبل التوثيق.';
const ORG_SUSPENDED_MESSAGE =
  'تم تعليق توثيق هذه المؤسسة. لا يمكن تقديم أو تعديل العروض أثناء التعليق.';

export class OrgAlertServiceError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'OrgAlertServiceError';
    this.status = status;
    this.code = code;
  }
}

export type OrgAlertResponseStatus = 'PENDING' | OrgResponseStatus;

export interface OrgAlertRequestingOrgDto {
  name: string;
  type: OrganizationType;
  wilayaCode: number;
  phone: string;
}

export interface OrgAlertCompatibleStockItemDto {
  bloodType: BloodType;
  unitsAvailable: number;
  netAvailable: number;
  isExactMatch: boolean;
}

export interface OrgAlertMyResponseDto {
  status: OrgAlertResponseStatus;
  bloodType: BloodType | null;
  unitsOffered: number | null;
  reservedAt: Date | null;
  expiresAt: Date | null;
  updatedAt: Date | null;
}

export interface OrgAlertItemDto {
  alertId: string;
  requestId: string;
  bloodType: BloodType;
  urgency: string;
  compatibilityMode: CompatibilityMode;
  unitsNeeded: number;
  unitsConfirmed: number;
  status: RequestStatus;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  requestingOrganization: OrgAlertRequestingOrgDto;
  distanceKm: number;
  compatibleStock: OrgAlertCompatibleStockItemDto[];
  myResponse: OrgAlertMyResponseDto;
  readAt: Date | null;
  sentAt: Date;
}

export interface OrgAlertReadResultDto {
  alertId: string;
  readAt: Date;
}

export interface OrgAlertRespondResultDto {
  alertId: string;
  requestId: string;
  status: OrgResponseStatus;
  bloodType: BloodType | null;
  unitsOffered: number | null;
  reservedAt: Date | null;
  expiresAt: Date | null;
  updatedAt: Date;
}

export type RespondToOrgAlertAction =
  | {
      action: 'OFFER';
      bloodType: BloodType;
      unitsOffered: number;
    }
  | {
      action: 'REJECT';
    };

interface OrgLifecycleRow {
  id: string;
  isVerified: boolean;
  suspendedAt: Date | null;
  archivedAt: Date | null;
}

interface RawOrgAlertRow {
  alertId: string;
  requestId: string;
  bloodType: BloodType;
  urgency: string;
  compatibilityMode: CompatibilityMode;
  unitsNeeded: number;
  unitsConfirmed: number;
  status: RequestStatus;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  requestingOrgName: string;
  requestingOrgType: OrganizationType;
  requestingOrgWilayaCode: number;
  requestingOrgPhone: string;
  distanceKm: number;
  responseStatus: OrgResponseStatus | null;
  responseBloodType: BloodType | null;
  responseUnitsOffered: number | null;
  responseReservedAt: Date | null;
  responseExpiresAt: Date | null;
  responseUpdatedAt: Date | null;
  readAt: Date | null;
  sentAt: Date;
}

interface RawMyStockRow {
  bloodType: BloodType;
  unitsAvailable: number;
  netAvailable: number;
}

interface LockedRequestRow {
  id: string;
  organizationId: string;
  bloodType: BloodType;
  unitsNeeded: number;
  unitsConfirmed: number;
  compatibilityMode: CompatibilityMode;
  status: RequestStatus;
}

function assertOrgCanReadAlerts(org: OrgLifecycleRow | undefined): asserts org is OrgLifecycleRow {
  if (!org) {
    throw new OrgAlertServiceError(404, ORG_NOT_FOUND_MESSAGE);
  }
  if (org.archivedAt) {
    throw new OrgAlertServiceError(403, ORG_ARCHIVED_MESSAGE, 'ORG_ARCHIVED');
  }
  if (!org.isVerified && !org.suspendedAt) {
    throw new OrgAlertServiceError(
      403,
      ORG_PENDING_MESSAGE,
      'ORG_PENDING_VERIFICATION'
    );
  }
}

function assertOrgCanRespondAlerts(org: OrgLifecycleRow | undefined): asserts org is OrgLifecycleRow {
  if (!org) {
    throw new OrgAlertServiceError(404, ORG_NOT_FOUND_MESSAGE);
  }
  if (org.archivedAt) {
    throw new OrgAlertServiceError(403, ORG_ARCHIVED_MESSAGE, 'ORG_ARCHIVED');
  }
  if (!org.isVerified) {
    if (org.suspendedAt) {
      throw new OrgAlertServiceError(403, ORG_SUSPENDED_MESSAGE, 'ORG_SUSPENDED');
    }
    throw new OrgAlertServiceError(
      403,
      ORG_PENDING_MESSAGE,
      'ORG_PENDING_VERIFICATION'
    );
  }
}

function formatMyResponse(
  status: OrgResponseStatus | null,
  bloodType: BloodType | null,
  unitsOffered: number | null,
  reservedAt: Date | null,
  expiresAt: Date | null,
  updatedAt: Date | null
): OrgAlertMyResponseDto {
  if (!status) {
    return {
      status: 'PENDING',
      bloodType: null,
      unitsOffered: null,
      reservedAt: null,
      expiresAt: null,
      updatedAt: null,
    };
  }

  if (status === OrgResponseStatus.REJECTED) {
    return {
      status,
      bloodType: null,
      unitsOffered: null,
      reservedAt: null,
      expiresAt: null,
      updatedAt: updatedAt ? new Date(updatedAt) : null,
    };
  }

  return {
    status,
    bloodType,
    unitsOffered: unitsOffered !== null ? Number(unitsOffered) : null,
    reservedAt: reservedAt ? new Date(reservedAt) : null,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    updatedAt: updatedAt ? new Date(updatedAt) : null,
  };
}

/**
 * List up to 50 most recent in-platform blood request alerts belonging to the
 * authenticated organization.
 * Includes OPEN requests and CANCELLED requests from the last 7 days only when
 * the organization had agreed/offered (`OFFERED`, `RESERVED`, or `CANCELLED`,
 * Decision 7). Includes ONLY the caller organization's own compatible net stock.
 */
export async function listOrgAlerts(
  organizationId: string
): Promise<OrgAlertItemDto[]> {
  const myOrg = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgCanReadAlerts(myOrg ?? undefined);

  const [rows, myStockRows] = await Promise.all([
    prisma.$queryRaw<RawOrgAlertRow[]>`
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
        req_org."name" AS "requestingOrgName",
        req_org."type" AS "requestingOrgType",
        req_org."wilaya_code" AS "requestingOrgWilayaCode",
        req_org."phone" AS "requestingOrgPhone",
        ROUND(
          calculate_distance_km(
            my_org."lat",
            my_org."lng",
            req_org."lat",
            req_org."lng"
          )
        )::int AS "distanceKm",
        r."status" AS "responseStatus",
        r."blood_type" AS "responseBloodType",
        r."units_offered" AS "responseUnitsOffered",
        r."reserved_at" AS "responseReservedAt",
        r."expires_at" AS "responseExpiresAt",
        r."updated_at" AS "responseUpdatedAt",
        ra."read_at" AS "readAt",
        ra."sent_at" AS "sentAt"
      FROM "request_alerts" ra
      INNER JOIN "blood_requests" br
        ON br."id" = ra."request_id"
      INNER JOIN "organizations" req_org
        ON req_org."id" = br."organization_id"
      INNER JOIN "organizations" my_org
        ON my_org."id" = ${organizationId}::uuid
      LEFT JOIN "org_responses" r
        ON r."request_id" = br."id"
        AND r."organization_id" = ${organizationId}::uuid
      WHERE ra."recipient_type" = 'ORGANIZATION'::"RecipientType"
        AND ra."recipient_id" = ${organizationId}::uuid
        AND (
          br."status" = 'OPEN'::"RequestStatus"
          OR (
            br."status" = 'CANCELLED'::"RequestStatus"
            AND br."cancelled_at" >= (${SQL_UTC_NOW} - make_interval(days => ${CANCELLED_ALERT_VISIBILITY_DAYS}::int))
            AND r."status" IN (
              'OFFERED'::"OrgResponseStatus",
              'RESERVED'::"OrgResponseStatus",
              'CANCELLED'::"OrgResponseStatus"
            )
          )
        )
      ORDER BY ra."sent_at" DESC, ra."id" ASC
      LIMIT ${ORG_ALERTS_LIST_LIMIT}
    `,
    prisma.$queryRaw<RawMyStockRow[]>`
      SELECT
        bs."blood_type" AS "bloodType",
        bs."units_available"::int AS "unitsAvailable",
        GREATEST(0, bs."units_available" - COALESCE(reserved."reserved_units", 0))::int AS "netAvailable"
      FROM "blood_stock" bs
      LEFT JOIN (
        SELECT
          "organization_id",
          "blood_type",
          COALESCE(SUM("units_offered"), 0)::int AS "reserved_units"
        FROM "org_responses"
        WHERE "organization_id" = ${organizationId}::uuid
          AND "status" = 'RESERVED'::"OrgResponseStatus"
          AND "expires_at" > ${SQL_UTC_NOW}
        GROUP BY "organization_id", "blood_type"
      ) reserved
        ON reserved."organization_id" = bs."organization_id"
        AND reserved."blood_type" = bs."blood_type"
      WHERE bs."organization_id" = ${organizationId}::uuid
    `,
  ]);

  const stockByBloodType = new Map<BloodType, RawMyStockRow>();
  for (const s of myStockRows) {
    stockByBloodType.set(s.bloodType, {
      bloodType: s.bloodType,
      unitsAvailable: Number(s.unitsAvailable),
      netAvailable: Number(s.netAvailable),
    });
  }

  return rows.map((row) => {
    const compatibleTypes = getCompatibleDonorBloodTypes(
      row.bloodType,
      row.compatibilityMode
    );
    const compatibleStock: OrgAlertCompatibleStockItemDto[] = [];
    for (const bt of compatibleTypes) {
      const entry = stockByBloodType.get(bt);
      if (entry && entry.netAvailable > 0) {
        compatibleStock.push({
          bloodType: bt,
          unitsAvailable: entry.unitsAvailable,
          netAvailable: entry.netAvailable,
          isExactMatch: isExactBloodTypeMatch(row.bloodType, bt),
        });
      }
    }
    compatibleStock.sort((a, b) => {
      if (a.isExactMatch !== b.isExactMatch) return a.isExactMatch ? -1 : 1;
      return b.netAvailable - a.netAvailable;
    });

    return {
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
      requestingOrganization: {
        name: row.requestingOrgName,
        type: row.requestingOrgType,
        wilayaCode: Number(row.requestingOrgWilayaCode),
        phone: row.requestingOrgPhone,
      },
      distanceKm: Number(row.distanceKm),
      compatibleStock,
      myResponse: formatMyResponse(
        row.responseStatus,
        row.responseBloodType,
        row.responseUnitsOffered,
        row.responseReservedAt,
        row.responseExpiresAt,
        row.responseUpdatedAt
      ),
      readAt: row.readAt ? new Date(row.readAt) : null,
      sentAt: new Date(row.sentAt),
    };
  });
}

/**
 * Mark an organization alert as read (sets `read_at` only on first read).
 * Returns 404 when the alert belongs to another organization to avoid enumeration.
 */
export async function markOrgAlertRead(
  organizationId: string,
  alertId: string
): Promise<OrgAlertReadResultDto> {
  const myOrg = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgCanReadAlerts(myOrg ?? undefined);

  const updated = await prisma.$queryRaw<Array<{ alertId: string; readAt: Date }>>`
    UPDATE "request_alerts"
    SET "read_at" = COALESCE("read_at", ${SQL_UTC_NOW})
    WHERE "id" = ${alertId}::uuid
      AND "recipient_type" = 'ORGANIZATION'::"RecipientType"
      AND "recipient_id" = ${organizationId}::uuid
    RETURNING "id" AS "alertId", "read_at" AS "readAt"
  `;

  if (updated.length === 0) {
    throw new OrgAlertServiceError(404, 'لم يتم العثور على التنبيه المطلوب.');
  }

  return {
    alertId: updated[0].alertId,
    readAt: new Date(updated[0].readAt),
  };
}

/**
 * Record an organization's OFFER or REJECT response to an in-platform request alert.
 *
 * DEADLOCK-FREE LOCK ORDERING:
 *   1. `organizations` (`ORDER BY id ASC FOR UPDATE` across both requesting & responding orgs)
 *   2. `blood_requests` (`FOR UPDATE`)
 *   3. `blood_stock` (`FOR UPDATE` on `(respondingOrgId, offeredBloodType)` when OFFER)
 *   4. `org_responses` (`upsert` guarded by `UNIQUE(request_id, organization_id)`)
 */
export async function respondToOrgAlert(
  actorUserId: string,
  organizationId: string,
  alertId: string,
  input: RespondToOrgAlertAction
): Promise<OrgAlertRespondResultDto> {
  const myOrgPrecheck = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgCanRespondAlerts(myOrgPrecheck ?? undefined);

  const alertLookup = await prisma.requestAlert.findFirst({
    where: {
      id: alertId,
      recipientType: RecipientType.ORGANIZATION,
      recipientId: organizationId,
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
    throw new OrgAlertServiceError(404, 'لم يتم العثور على التنبيه المطلوب.');
  }

  if (alertLookup.request.organizationId === organizationId) {
    throw new OrgAlertServiceError(
      409,
      'لا يمكن للمؤسسة الاستجابة لطلب صادر عنها.',
      'CANNOT_RESPOND_OWN_REQUEST'
    );
  }

  const orgIdsToLock = [alertLookup.request.organizationId, organizationId].sort();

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

    const lockedMyOrg = lockedOrgs.find((o) => o.id === organizationId);
    const lockedRequestingOrg = lockedOrgs.find(
      (o) => o.id === alertLookup.request.organizationId
    );

    assertOrgCanRespondAlerts(lockedMyOrg);

    // 2. Lock blood request row second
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
      WHERE "id" = ${alertLookup.requestId}::uuid
        AND "organization_id" = ${alertLookup.request.organizationId}::uuid
      FOR UPDATE
    `;

    const verifiedAlert = await tx.requestAlert.findFirst({
      where: {
        id: alertId,
        recipientType: RecipientType.ORGANIZATION,
        recipientId: organizationId,
      },
      select: { id: true },
    });

    if (!verifiedAlert || lockedRequests.length === 0) {
      throw new OrgAlertServiceError(404, 'لم يتم العثور على التنبيه المطلوب.');
    }

    const lockedRequest = lockedRequests[0];

    if (lockedRequest.status !== RequestStatus.OPEN) {
      throw new OrgAlertServiceError(
        409,
        'لم تعد حالة طلب الدم مفتوحة للاستجابة.',
        'REQUEST_NOT_OPEN'
      );
    }

    if (
      !lockedRequestingOrg ||
      !lockedRequestingOrg.isVerified ||
      lockedRequestingOrg.archivedAt !== null
    ) {
      throw new OrgAlertServiceError(
        409,
        'المؤسسة الطالبة غير مؤهلة حاليًا لتلقي العروض.',
        'REQUESTING_ORG_INELIGIBLE'
      );
    }

    const existingResponse = await tx.orgResponse.findUnique({
      where: {
        requestId_organizationId: {
          requestId: lockedRequest.id,
          organizationId,
        },
      },
      select: {
        id: true,
        status: true,
        bloodType: true,
        unitsOffered: true,
        reservedAt: true,
        expiresAt: true,
        updatedAt: true,
      },
    });

    if (existingResponse) {
      if (existingResponse.status === OrgResponseStatus.RESERVED) {
        throw new OrgAlertServiceError(
          409,
          'تم حجز عرض مؤسستك لهذا الطلب ولا يمكن تعديله أو سحبه حاليًا.',
          'ORG_RESPONSE_ALREADY_RESERVED'
        );
      }
      if (existingResponse.status === OrgResponseStatus.CONFIRMED) {
        throw new OrgAlertServiceError(
          409,
          'تم تأكيد هذا العرض مسبقًا ولا يمكن تعديله.',
          'ORG_RESPONSE_ALREADY_CONFIRMED'
        );
      }
      if (
        existingResponse.status === OrgResponseStatus.CANCELLED ||
        existingResponse.status === OrgResponseStatus.EXPIRED
      ) {
        throw new OrgAlertServiceError(
          409,
          'لم يعد هذا العرض قابلًا للتعديل.',
          'ORG_RESPONSE_CLOSED'
        );
      }
    }

    if (input.action === 'REJECT') {
      if (existingResponse?.status === OrgResponseStatus.REJECTED) {
        return {
          alertId,
          requestId: lockedRequest.id,
          status: existingResponse.status,
          bloodType: null,
          unitsOffered: null,
          reservedAt: null,
          expiresAt: null,
          updatedAt: existingResponse.updatedAt,
        };
      }

      const saved = await tx.orgResponse.upsert({
        where: {
          requestId_organizationId: {
            requestId: lockedRequest.id,
            organizationId,
          },
        },
        update: {
          status: OrgResponseStatus.REJECTED,
          reservedAt: null,
          expiresAt: null,
          confirmedAt: null,
        },
        create: {
          requestId: lockedRequest.id,
          organizationId,
          // Table requires NOT NULL blood_type & units_offered > 0; masked to null in REJECTED DTO
          bloodType: lockedRequest.bloodType,
          unitsOffered: 1,
          status: OrgResponseStatus.REJECTED,
        },
        select: {
          id: true,
          status: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId,
          entityName: 'org_response',
          entityId: saved.id,
          action: 'ORG_RESPONDED',
          oldValues: existingResponse
            ? {
                status: existingResponse.status,
                bloodType: existingResponse.bloodType,
                unitsOffered: existingResponse.unitsOffered,
              }
            : undefined,
          newValues: {
            status: OrgResponseStatus.REJECTED,
            requestId: lockedRequest.id,
            organizationId,
            alertId,
          },
        },
      });

      return {
        alertId,
        requestId: lockedRequest.id,
        status: saved.status,
        bloodType: null,
        unitsOffered: null,
        reservedAt: null,
        expiresAt: null,
        updatedAt: saved.updatedAt,
      };
    }

    // OFFER path
    const compatibleTypes = getCompatibleDonorBloodTypes(
      lockedRequest.bloodType,
      lockedRequest.compatibilityMode
    );
    if (!compatibleTypes.includes(input.bloodType)) {
      throw new OrgAlertServiceError(
        409,
        'فصيلة الدم المختارة غير متوافقة مع متطلبات هذا الطلب.',
        'ORG_BLOOD_TYPE_INCOMPATIBLE'
      );
    }

    const remainingNeeded = lockedRequest.unitsNeeded - lockedRequest.unitsConfirmed;
    if (remainingNeeded <= 0) {
      throw new OrgAlertServiceError(
        409,
        'اكتملت الوحدات المطلوبة لهذا الطلب بالفعل.',
        'REQUEST_UNITS_ALREADY_MET'
      );
    }

    if (input.unitsOffered > remainingNeeded) {
      throw new OrgAlertServiceError(
        409,
        `عدد الوحدات المعروضة (${input.unitsOffered}) يتجاوز الوحدات المتبقية المطلوبة (${remainingNeeded}).`,
        'OFFER_EXCEEDS_REMAINING_UNITS'
      );
    }

    // 3. Lock responder's blood_stock row for the offered blood type
    const lockedStockRows = await tx.$queryRaw<Array<{ unitsAvailable: number }>>`
      SELECT "units_available"::int AS "unitsAvailable"
      FROM "blood_stock"
      WHERE "organization_id" = ${organizationId}::uuid
        AND "blood_type" = ${input.bloodType}::"BloodType"
      FOR UPDATE
    `;

    const stockUnits = lockedStockRows[0]?.unitsAvailable ?? 0;

    const activeReservedRows = await tx.$queryRaw<Array<{ reservedUnits: number }>>`
      SELECT COALESCE(SUM("units_offered"), 0)::int AS "reservedUnits"
      FROM "org_responses"
      WHERE "organization_id" = ${organizationId}::uuid
        AND "blood_type" = ${input.bloodType}::"BloodType"
        AND "status" = 'RESERVED'::"OrgResponseStatus"
        AND "expires_at" > ${SQL_UTC_NOW}
    `;
    const activeReserved = Number(activeReservedRows[0]?.reservedUnits ?? 0);
    const netAvailable = Math.max(0, stockUnits - activeReserved);

    if (input.unitsOffered > netAvailable) {
      throw new OrgAlertServiceError(
        409,
        `الرصيد الصافي المتاح من هذه الفصيلة (${netAvailable}) لا يكفي للكمية المعروضة (${input.unitsOffered}).`,
        'INSUFFICIENT_NET_STOCK'
      );
    }

    if (
      existingResponse?.status === OrgResponseStatus.OFFERED &&
      existingResponse.bloodType === input.bloodType &&
      existingResponse.unitsOffered === input.unitsOffered
    ) {
      return {
        alertId,
        requestId: lockedRequest.id,
        status: existingResponse.status,
        bloodType: existingResponse.bloodType,
        unitsOffered: existingResponse.unitsOffered,
        reservedAt: existingResponse.reservedAt,
        expiresAt: existingResponse.expiresAt,
        updatedAt: existingResponse.updatedAt,
      };
    }

    const saved = await tx.orgResponse.upsert({
      where: {
        requestId_organizationId: {
          requestId: lockedRequest.id,
          organizationId,
        },
      },
      update: {
        bloodType: input.bloodType,
        unitsOffered: input.unitsOffered,
        status: OrgResponseStatus.OFFERED,
        reservedAt: null,
        expiresAt: null,
        confirmedAt: null,
      },
      create: {
        requestId: lockedRequest.id,
        organizationId,
        bloodType: input.bloodType,
        unitsOffered: input.unitsOffered,
        status: OrgResponseStatus.OFFERED,
      },
      select: {
        id: true,
        status: true,
        bloodType: true,
        unitsOffered: true,
        reservedAt: true,
        expiresAt: true,
        updatedAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        entityName: 'org_response',
        entityId: saved.id,
        action: 'ORG_RESPONDED',
        oldValues: existingResponse
          ? {
              status: existingResponse.status,
              bloodType: existingResponse.bloodType,
              unitsOffered: existingResponse.unitsOffered,
            }
          : undefined,
        newValues: {
          status: OrgResponseStatus.OFFERED,
          bloodType: saved.bloodType,
          unitsOffered: saved.unitsOffered,
          requestId: lockedRequest.id,
          organizationId,
          alertId,
        },
      },
    });

    return {
      alertId,
      requestId: lockedRequest.id,
      status: saved.status,
      bloodType: saved.bloodType,
      unitsOffered: saved.unitsOffered,
      reservedAt: saved.reservedAt,
      expiresAt: saved.expiresAt,
      updatedAt: saved.updatedAt,
    };
  });
}
