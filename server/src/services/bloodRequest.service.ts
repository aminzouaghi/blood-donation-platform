import {
  BloodType,
  CompatibilityMode,
  DonorResponseStatus,
  OrganizationType,
  OrgResponseStatus,
  RecipientType,
  RequestStatus,
  UrgencyLevel,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import { CreateBloodRequestInput } from '../schemas/bloodRequest.schemas.js';
import {
  AlertDispatchSummary,
  DispatchAlertsOptions,
  dispatchAlertsSafely,
} from './alertDispatch.service.js';
import { MAX_MATCHING_RADIUS_KM } from './matching.service.js';

export const DEFAULT_ROUND_1_RADIUS_KM = 20.0;

const ORG_NOT_FOUND_MESSAGE = 'لم يتم العثور على المؤسسة الصحية.';
const ORG_ARCHIVED_MESSAGE =
  'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.';
const ORG_PENDING_MESSAGE =
  'المؤسسة قيد التدقيق الإداري ولم يتم اعتمادها بعد. لا يمكن تنفيذ هذا الإجراء قبل التوثيق.';
const ORG_SUSPENDED_CREATE_MESSAGE =
  'تم تعليق توثيق هذه المؤسسة. لا يمكن إنشاء طلبات دم جديدة أثناء التعليق.';
const DUPLICATE_OPEN_REQUEST_MESSAGE =
  'يوجد طلب دم مفتوح حاليًا لهذه الفصيلة في مؤسستك.';
const REQUEST_NOT_FOUND_MESSAGE = 'لم يتم العثور على طلب الدم المطلوب.';
const REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE =
  'ليس لديك الصلاحية للوصول إلى طلب يخص مؤسسة أخرى.';
const REQUEST_NOT_OPEN_MESSAGE =
  'لا يمكن إلغاء هذا الطلب لأن حالته لم تعد مفتوحة.';

export interface BloodRequestResponseDto {
  id: string;
  bloodType: BloodType;
  unitsNeeded: number;
  unitsConfirmed: number;
  urgency: UrgencyLevel;
  compatibilityMode: CompatibilityMode;
  status: RequestStatus;
  currentRound: number;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  createdAt: Date;
}

export interface OrgActorContext {
  userId: string;
  organizationId: string;
}

interface OrgLockRow {
  id: string;
  isVerified: boolean;
  suspendedAt: Date | null;
  archivedAt: Date | null;
}

export class BloodRequestServiceError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'BloodRequestServiceError';
    this.status = status;
    this.code = code;
  }
}

const BLOOD_REQUEST_SELECT = {
  id: true,
  bloodType: true,
  unitsNeeded: true,
  unitsConfirmed: true,
  urgency: true,
  compatibilityMode: true,
  status: true,
  currentRound: true,
  cancellationReason: true,
  cancelledAt: true,
  createdAt: true,
} as const;

function formatBloodRequest(row: BloodRequestResponseDto): BloodRequestResponseDto {
  return {
    id: row.id,
    bloodType: row.bloodType,
    unitsNeeded: row.unitsNeeded,
    unitsConfirmed: row.unitsConfirmed,
    urgency: row.urgency,
    compatibilityMode: row.compatibilityMode,
    status: row.status,
    currentRound: row.currentRound,
    cancellationReason: row.cancellationReason,
    cancelledAt: row.cancelledAt,
    createdAt: row.createdAt,
  };
}

function assertOrgCanCreateRequest(org: OrgLockRow | undefined): asserts org is OrgLockRow {
  if (!org) {
    throw new BloodRequestServiceError(404, ORG_NOT_FOUND_MESSAGE);
  }
  if (org.archivedAt) {
    throw new BloodRequestServiceError(403, ORG_ARCHIVED_MESSAGE, 'ORG_ARCHIVED');
  }
  if (!org.isVerified) {
    if (org.suspendedAt) {
      throw new BloodRequestServiceError(
        403,
        ORG_SUSPENDED_CREATE_MESSAGE,
        'ORG_SUSPENDED'
      );
    }
    throw new BloodRequestServiceError(
      403,
      ORG_PENDING_MESSAGE,
      'ORG_PENDING_VERIFICATION'
    );
  }
}

/**
 * Decision 20: Verified OR suspended organizations can view and cancel their own OPEN requests,
 * whereas pending and archived organizations are rejected.
 */
function assertOrgCanAccessOrCancel(org: OrgLockRow | undefined): asserts org is OrgLockRow {
  if (!org) {
    throw new BloodRequestServiceError(404, ORG_NOT_FOUND_MESSAGE);
  }
  if (org.archivedAt) {
    throw new BloodRequestServiceError(403, ORG_ARCHIVED_MESSAGE, 'ORG_ARCHIVED');
  }
  if (!org.isVerified && !org.suspendedAt) {
    throw new BloodRequestServiceError(
      403,
      ORG_PENDING_MESSAGE,
      'ORG_PENDING_VERIFICATION'
    );
  }
}

function parseRadiusKm(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_MATCHING_RADIUS_KM) {
    return fallback;
  }
  return parsed;
}

/**
 * Create an urgent blood request atomically while serializing per-organization
 * open-request checks via FOR UPDATE on the organization row.
 */
export async function createBloodRequest(
  actor: OrgActorContext,
  input: CreateBloodRequestInput
): Promise<BloodRequestResponseDto> {
  return prisma.$transaction(async (tx) => {
    const lockedOrgs = await tx.$queryRaw<OrgLockRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    const org = lockedOrgs[0];
    assertOrgCanCreateRequest(org);

    const existingOpen = await tx.bloodRequest.findFirst({
      where: {
        organizationId: actor.organizationId,
        bloodType: input.bloodType,
        status: RequestStatus.OPEN,
      },
      select: { id: true },
    });

    if (existingOpen) {
      throw new BloodRequestServiceError(
        409,
        DUPLICATE_OPEN_REQUEST_MESSAGE,
        'DUPLICATE_OPEN_REQUEST'
      );
    }

    const roundSetting = await tx.appSetting.findUnique({
      where: { key: 'round_1_radius_km' },
      select: { value: true },
    });
    const currentRadiusKm = parseRadiusKm(
      roundSetting?.value,
      DEFAULT_ROUND_1_RADIUS_KM
    );

    const created = await tx.bloodRequest.create({
      data: {
        organizationId: actor.organizationId,
        bloodType: input.bloodType,
        unitsNeeded: input.unitsNeeded,
        unitsConfirmed: 0,
        urgency: input.urgency,
        compatibilityMode: input.compatibilityMode,
        status: RequestStatus.OPEN,
        currentRound: 1,
        currentRadiusKm,
        roundStartedAt: new Date(),
      },
      select: BLOOD_REQUEST_SELECT,
    });

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId,
        entityName: 'blood_request',
        entityId: created.id,
        action: 'BLOOD_REQUEST_CREATED',
        newValues: {
          organizationId: actor.organizationId,
          bloodType: created.bloodType,
          unitsNeeded: created.unitsNeeded,
          urgency: created.urgency,
          compatibilityMode: created.compatibilityMode,
          status: created.status,
          currentRound: created.currentRound,
          currentRadiusKm,
        },
      },
    });

    return formatBloodRequest(created);
  });
}

export interface CreateBloodRequestWithAlertsResult {
  bloodRequest: BloodRequestResponseDto;
  alerts: AlertDispatchSummary;
}

/**
 * Create a blood request in its own committed transaction, then dispatch alerts
 * in a separate transaction so unexpected dispatch failures never roll back the
 * saved blood request.
 */
export async function createBloodRequestAndDispatchAlerts(
  actor: OrgActorContext,
  input: CreateBloodRequestInput,
  dispatchFn: (
    requestId: string,
    options?: DispatchAlertsOptions
  ) => Promise<AlertDispatchSummary> = dispatchAlertsSafely
): Promise<CreateBloodRequestWithAlertsResult> {
  const bloodRequest = await createBloodRequest(actor, input);
  const alerts = await dispatchFn(bloodRequest.id, {
    actorUserId: actor.userId,
  });

  return {
    bloodRequest,
    alerts,
  };
}

/**
 * Explicitly retry/re-run idempotent donor alert dispatch for an OPEN request
 * owned by a verified, non-archived requesting organization.
 */
export async function retryBloodRequestAlertDispatch(
  actor: OrgActorContext,
  requestId: string
): Promise<AlertDispatchSummary> {
  const org = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgCanCreateRequest(org ?? undefined);

  const request = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      organizationId: true,
      status: true,
    },
  });

  if (!request) {
    throw new BloodRequestServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
  }

  if (request.organizationId !== actor.organizationId) {
    throw new BloodRequestServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
  }

  if (request.status !== RequestStatus.OPEN) {
    throw new BloodRequestServiceError(
      409,
      'لا يمكن إرسال تنبيهات لطلب دم لم تعد حالته مفتوحة.',
      'REQUEST_NOT_OPEN'
    );
  }

  return dispatchAlertsSafely(request.id, {
    actorUserId: actor.userId,
  });
}

export interface ListOrgBloodRequestsOptions {
  status?: RequestStatus;
  excludeCancelled?: boolean;
  days?: number;
  page?: number;
  limit?: number;
}

export interface ListOrgBloodRequestsResult {
  bloodRequests: BloodRequestResponseDto[];
  pagination: AdminBloodRequestsPaginationDto;
}

/**
 * List blood requests belonging strictly to the caller's organization.
 */
export async function listBloodRequests(
  organizationId: string,
  options: ListOrgBloodRequestsOptions = {}
): Promise<ListOrgBloodRequestsResult> {
  const { status, excludeCancelled = false, days, page = 1, limit = 10 } = options;

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgCanAccessOrCancel(org ?? undefined);

  const createdAtFilter = days
    ? { createdAt: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } }
    : {};

  const where = {
    organizationId,
    ...createdAtFilter,
    ...(status
      ? { status }
      : excludeCancelled
        ? { status: { not: RequestStatus.CANCELLED } }
        : {}),
  };

  const [totalItems, rows] = await Promise.all([
    prisma.bloodRequest.count({ where }),
    prisma.bloodRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: BLOOD_REQUEST_SELECT,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  return {
    bloodRequests: rows.map(formatBloodRequest),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Get a single blood request belonging to the caller's organization.
 */
export async function getBloodRequestById(
  organizationId: string,
  requestId: string
): Promise<BloodRequestResponseDto> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  assertOrgCanAccessOrCancel(org ?? undefined);

  const row = await prisma.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      ...BLOOD_REQUEST_SELECT,
      organizationId: true,
    },
  });

  if (!row) {
    throw new BloodRequestServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
  }

  if (row.organizationId !== organizationId) {
    throw new BloodRequestServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
  }

  return formatBloodRequest(row);
}

/**
 * Atomically cancel an OPEN blood request with a mandatory reason and audit log.
 * Isolated in bloodRequest.service.ts so Step 7 can extend it to release pending
 * offers/reservations and notify consenting responders inside the same transaction.
 */
export async function cancelBloodRequest(
  actor: OrgActorContext,
  requestId: string,
  reason: string
): Promise<BloodRequestResponseDto> {
  return prisma.$transaction(async (tx) => {
    const lockedOrgs = await tx.$queryRaw<OrgLockRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    assertOrgCanAccessOrCancel(lockedOrgs[0]);

    const updatedRows = await tx.$queryRaw<BloodRequestResponseDto[]>`
      UPDATE "blood_requests"
      SET "status" = 'CANCELLED'::"RequestStatus",
          "cancellation_reason" = ${reason},
          "cancelled_at" = ${SQL_UTC_NOW},
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "id" = ${requestId}::uuid
        AND "organization_id" = ${actor.organizationId}::uuid
        AND "status" = 'OPEN'::"RequestStatus"
      RETURNING
        "id",
        "blood_type" AS "bloodType",
        "units_needed" AS "unitsNeeded",
        "units_confirmed" AS "unitsConfirmed",
        "urgency",
        "compatibility_mode" AS "compatibilityMode",
        "status",
        "current_round" AS "currentRound",
        "cancellation_reason" AS "cancellationReason",
        "cancelled_at" AS "cancelledAt",
        "created_at" AS "createdAt"
    `;

    if (updatedRows.length === 0) {
      const existing = await tx.bloodRequest.findUnique({
        where: { id: requestId },
        select: {
          id: true,
          organizationId: true,
          status: true,
        },
      });

      if (!existing) {
        throw new BloodRequestServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
      }

      if (existing.organizationId !== actor.organizationId) {
        throw new BloodRequestServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
      }

      throw new BloodRequestServiceError(
        409,
        REQUEST_NOT_OPEN_MESSAGE,
        'REQUEST_NOT_OPEN'
      );
    }

    const cancelled = updatedRows[0];

    const releasedOrgResponses = await tx.$queryRaw<
      Array<{
        id: string;
        organizationId: string;
        bloodType: BloodType;
        unitsOffered: number;
      }>
    >`
      UPDATE "org_responses"
      SET "status" = 'CANCELLED'::"OrgResponseStatus",
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "request_id" = ${cancelled.id}::uuid
        AND "status" IN ('OFFERED'::"OrgResponseStatus", 'RESERVED'::"OrgResponseStatus")
      RETURNING
        "id",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_offered"::int AS "unitsOffered"
    `;

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId,
        entityName: 'blood_request',
        entityId: cancelled.id,
        action: 'BLOOD_REQUEST_CANCELLED',
        oldValues: { status: RequestStatus.OPEN },
        newValues: {
          status: RequestStatus.CANCELLED,
          cancellationReason: cancelled.cancellationReason,
          cancelledAt: cancelled.cancelledAt,
          releasedOrgResponsesCount: releasedOrgResponses.length,
        },
      },
    });

    if (releasedOrgResponses.length > 0) {
      await tx.auditLog.createMany({
        data: releasedOrgResponses.map((rel) => ({
          actorUserId: actor.userId,
          entityName: 'org_response',
          entityId: rel.id,
          action: 'ORG_OFFER_RELEASED_ON_CANCEL',
          newValues: {
            status: 'CANCELLED',
            requestId: cancelled.id,
            organizationId: rel.organizationId,
            bloodType: rel.bloodType,
            unitsOffered: rel.unitsOffered,
          },
        })),
      });
    }

    return formatBloodRequest(cancelled);
  });
}

/**
 * Close a fulfilled blood request (`unitsConfirmed >= unitsNeeded`) from OPEN or FULFILLED -> CLOSED.
 */
export async function closeBloodRequest(
  actor: OrgActorContext,
  requestId: string
): Promise<BloodRequestResponseDto> {
  return prisma.$transaction(async (tx) => {
    const lockedOrgs = await tx.$queryRaw<OrgLockRow[]>`
      SELECT
        "id",
        "is_verified" AS "isVerified",
        "suspended_at" AS "suspendedAt",
        "archived_at" AS "archivedAt"
      FROM "organizations"
      WHERE "id" = ${actor.organizationId}::uuid
      FOR UPDATE
    `;

    assertOrgCanAccessOrCancel(lockedOrgs[0]);

    const lockedRequests = await tx.$queryRaw<
      Array<BloodRequestResponseDto & { organizationId: string }>
    >`
      SELECT
        "id",
        "organization_id" AS "organizationId",
        "blood_type" AS "bloodType",
        "units_needed"::int AS "unitsNeeded",
        "units_confirmed"::int AS "unitsConfirmed",
        "urgency",
        "compatibility_mode" AS "compatibilityMode",
        "status",
        "current_round"::int AS "currentRound",
        "cancellation_reason" AS "cancellationReason",
        "cancelled_at" AS "cancelledAt",
        "created_at" AS "createdAt"
      FROM "blood_requests"
      WHERE "id" = ${requestId}::uuid
      FOR UPDATE
    `;

    const existing = lockedRequests[0];
    if (!existing) {
      throw new BloodRequestServiceError(404, REQUEST_NOT_FOUND_MESSAGE);
    }

    if (existing.organizationId !== actor.organizationId) {
      throw new BloodRequestServiceError(403, REQUEST_FORBIDDEN_OTHER_ORG_MESSAGE);
    }

    if (existing.status === RequestStatus.CLOSED) {
      return formatBloodRequest(existing);
    }

    if (existing.status === RequestStatus.CANCELLED) {
      throw new BloodRequestServiceError(
        409,
        REQUEST_NOT_OPEN_MESSAGE,
        'REQUEST_NOT_OPEN'
      );
    }

    if (existing.unitsConfirmed < existing.unitsNeeded) {
      throw new BloodRequestServiceError(
        409,
        'لا يمكن إغلاق الطلب قبل اكتمال الوحدات المؤكدة؛ يمكنك إلغاء الطلب مع ذكر السبب.',
        'REQUEST_NOT_FULFILLED'
      );
    }

    const updatedRows = await tx.$queryRaw<BloodRequestResponseDto[]>`
      UPDATE "blood_requests"
      SET "status" = 'CLOSED'::"RequestStatus",
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "id" = ${existing.id}::uuid
      RETURNING
        "id",
        "blood_type" AS "bloodType",
        "units_needed" AS "unitsNeeded",
        "units_confirmed" AS "unitsConfirmed",
        "urgency",
        "compatibility_mode" AS "compatibilityMode",
        "status",
        "current_round" AS "currentRound",
        "cancellation_reason" AS "cancellationReason",
        "cancelled_at" AS "cancelledAt",
        "created_at" AS "createdAt"
    `;

    await tx.$queryRaw`
      UPDATE "org_responses"
      SET "status" = 'CANCELLED'::"OrgResponseStatus",
          "updated_at" = ${SQL_UTC_NOW}
      WHERE "request_id" = ${existing.id}::uuid
        AND "status" IN ('OFFERED'::"OrgResponseStatus", 'RESERVED'::"OrgResponseStatus")
    `;

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId,
        entityName: 'blood_request',
        entityId: existing.id,
        action: 'BLOOD_REQUEST_CLOSED',
        oldValues: { status: existing.status, unitsConfirmed: existing.unitsConfirmed },
        newValues: { status: RequestStatus.CLOSED, unitsConfirmed: existing.unitsConfirmed },
      },
    });

    return formatBloodRequest(updatedRows[0]);
  });
}

export interface AdminBloodRequestItemDto extends BloodRequestResponseDto {
  organization: {
    id: string;
    name: string;
    type: OrganizationType;
    wilayaCode: number;
  };
  counts: {
    donorsAlerted: number;
    donorsAccepted: number;
    donorsConfirmed: number;
    orgsAlerted: number;
    orgsOffered: number;
    orgsReserved: number;
    orgsConfirmed: number;
  };
}

export interface AdminBloodRequestsSummaryDto {
  total: number;
  open: number;
  fulfilled: number;
  closed: number;
  cancelled: number;
}

export interface AdminBloodRequestsPaginationDto {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface AdminBloodRequestsListResult {
  summary: AdminBloodRequestsSummaryDto;
  bloodRequests: AdminBloodRequestItemDto[];
  pagination: AdminBloodRequestsPaginationDto;
}

export interface ListAdminBloodRequestsOptions {
  status?: RequestStatus;
  excludeCancelled?: boolean;
  days?: number;
  page?: number;
  limit?: number;
}

/**
 * List platform blood requests for SUPER_ADMIN read-only monitoring.
 * Strictly returns requesting organization identifiers plus aggregate alert,
 * response, and confirmation counts with zero donor PII.
 */
export async function listAdminBloodRequests(
  options: ListAdminBloodRequestsOptions = {}
): Promise<AdminBloodRequestsListResult> {
  const { status, excludeCancelled = false, days, page = 1, limit = 10 } = options;

  const createdAtFilter = days
    ? { createdAt: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } }
    : {};

  const where = status
    ? { status, ...createdAtFilter }
    : excludeCancelled
      ? { status: { not: RequestStatus.CANCELLED }, ...createdAtFilter }
      : createdAtFilter;

  const [statusGroups, totalItems, rows] = await Promise.all([
    prisma.bloodRequest.groupBy({
      by: ['status'],
      where: createdAtFilter,
      _count: { _all: true },
    }),
    prisma.bloodRequest.count({ where }),
    prisma.bloodRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        ...BLOOD_REQUEST_SELECT,
        organization: {
          select: {
            id: true,
            name: true,
            type: true,
            wilayaCode: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const pagination: AdminBloodRequestsPaginationDto = {
    page,
    limit,
    totalItems,
    totalPages,
  };

  const summary: AdminBloodRequestsSummaryDto = {
    total: 0,
    open: 0,
    fulfilled: 0,
    closed: 0,
    cancelled: 0,
  };

  for (const group of statusGroups) {
    const count = group._count._all;
    summary.total += count;
    if (group.status === RequestStatus.OPEN) summary.open = count;
    else if (group.status === RequestStatus.FULFILLED) summary.fulfilled = count;
    else if (group.status === RequestStatus.CLOSED) summary.closed = count;
    else if (group.status === RequestStatus.CANCELLED) summary.cancelled = count;
  }

  if (rows.length === 0) {
    return { summary, bloodRequests: [], pagination };
  }

  const requestIds = rows.map((row) => row.id);

  const [alertGroups, donorAcceptGroups, donationGroups, orgResponseGroups] =
    await Promise.all([
      prisma.requestAlert.groupBy({
        by: ['requestId', 'recipientType'],
        where: { requestId: { in: requestIds } },
        _count: { _all: true },
      }),
      prisma.donorResponse.groupBy({
        by: ['requestId'],
        where: {
          requestId: { in: requestIds },
          status: DonorResponseStatus.ACCEPTED,
        },
        _count: { _all: true },
      }),
      prisma.donation.groupBy({
        by: ['requestId'],
        where: { requestId: { in: requestIds } },
        _count: { _all: true },
      }),
      prisma.orgResponse.groupBy({
        by: ['requestId', 'status'],
        where: { requestId: { in: requestIds } },
        _count: { _all: true },
      }),
    ]);

  const countsMap = new Map<string, AdminBloodRequestItemDto['counts']>();
  for (const requestId of requestIds) {
    countsMap.set(requestId, {
      donorsAlerted: 0,
      donorsAccepted: 0,
      donorsConfirmed: 0,
      orgsAlerted: 0,
      orgsOffered: 0,
      orgsReserved: 0,
      orgsConfirmed: 0,
    });
  }

  for (const row of alertGroups) {
    const entry = countsMap.get(row.requestId);
    if (!entry) continue;
    if (row.recipientType === RecipientType.DONOR) {
      entry.donorsAlerted = row._count._all;
    } else if (row.recipientType === RecipientType.ORGANIZATION) {
      entry.orgsAlerted = row._count._all;
    }
  }

  for (const row of donorAcceptGroups) {
    const entry = countsMap.get(row.requestId);
    if (entry) entry.donorsAccepted = row._count._all;
  }

  for (const row of donationGroups) {
    if (!row.requestId) continue;
    const entry = countsMap.get(row.requestId);
    if (entry) entry.donorsConfirmed = row._count._all;
  }

  for (const row of orgResponseGroups) {
    const entry = countsMap.get(row.requestId);
    if (!entry) continue;
    if (row.status === OrgResponseStatus.OFFERED) {
      entry.orgsOffered = row._count._all;
    } else if (row.status === OrgResponseStatus.RESERVED) {
      entry.orgsReserved = row._count._all;
    } else if (row.status === OrgResponseStatus.CONFIRMED) {
      entry.orgsConfirmed = row._count._all;
    }
  }

  return {
    summary,
    pagination,
    bloodRequests: rows.map((row) => ({
      ...formatBloodRequest(row),
      organization: {
        id: row.organization.id,
        name: row.organization.name,
        type: row.organization.type,
        wilayaCode: row.organization.wilayaCode,
      },
      counts: countsMap.get(row.id)!,
    })),
  };
}
