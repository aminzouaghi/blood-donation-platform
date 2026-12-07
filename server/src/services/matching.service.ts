import { BloodType, CompatibilityMode, Prisma, RequestStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW, SQL_UTC_TODAY } from '../lib/sqlTime.js';

export type MatchingDbClient = Prisma.TransactionClient | typeof prisma;
import {
  getCompatibleDonorBloodTypes,
  isExactBloodTypeMatch,
} from '../lib/bloodCompatibility.js';
import { STOCK_STALE_DAYS } from '../controllers/stock.controller.js';
import {
  MatchedDonor,
  MatchedOrganization,
  MatchingQueryOptions,
  MatchingResult,
} from '../types/matching.types.js';

/**
 * INTERNAL SERVER-ONLY SERVICE (Step 6 - Geographic & Blood Compatibility Matching).
 *
 * SECURITY & PRIVACY INVARIANT:
 * - This service returns internal matching results (including donor userIds and
 *   exact distances) strictly for consumption by server-side workflows (Step 7
 *   notifications/responses and Step 8 escalation cron).
 * - Its output MUST NEVER be returned directly by any HTTP endpoint or serialized
 *   into HTTP responses, and donor details MUST NEVER be written to logs.
 * - Donor phone numbers, emails, and coordinates are intentionally omitted from
 *   donor outputs and must remain hidden until explicit donor acceptance (Step 7).
 *
 * KNOWN LIMITATIONS (DOCUMENTED FOR STEP 7 / STEP 8):
 * 1. `org_responses` units with status `RESERVED` are NOT subtracted in Step 6
 *    because no response rows exist before Step 7 and `org_responses` currently
 *    lacks a `blood_type` column. Adding `blood_type` to `org_responses` and
 *    subtracting active non-expired `RESERVED` units is deferred to Step 7.
 * 2. Donor eligibility interval (`min_days_between_donations`, fallback 90 days)
 *    is enforced server-side here using UTC (`((NOW() AT TIME ZONE 'UTC')::date)`)
 *    compared against `donors.last_donation_date` (`DATE`), while all raw SQL
 *    timestamp writes and comparisons use `(NOW() AT TIME ZONE 'UTC')`. Because
 *    `last_donation_date` is a calendar date, the remaining timezone boundary
 *    limitation applies only to the donation day itself (one hour around
 *    midnight relative to Algeria time, `Africa/Algiers`, UTC+1).
 * 3. Requesting Organization Guard (Decision 20): Suspended organizations may
 *    retain existing `OPEN` requests so they can cancel them, which means `OPEN`
 *    requests can belong to non-verified organizations. Matching MUST verify that
 *    the requesting organization itself is verified (`isVerified = true`) and
 *    non-archived (`archivedAt = null`), throwing
 *    `MatchingRequestingOrganizationIneligibleError` (`REQUESTING_ORG_INELIGIBLE`)
 *    otherwise so alerts are never dispatched on behalf of a suspended/archived
 *    organization. Steps 7 and 8 must catch and skip requests that throw this error.
 */

export const DEFAULT_MIN_DAYS_BETWEEN_DONATIONS = 90;
export const DEFAULT_ROUND_2_RADIUS_KM = 50.0;
export const DEFAULT_ROUND_3_FALLBACK_RADIUS_KM = 100.0;
export const MAX_MATCHING_RADIUS_KM = 500;

const KM_PER_DEGREE_LAT = 110.574;
const KM_PER_DEGREE_LNG_AT_EQUATOR = 111.32;
const BOUNDING_BOX_SAFETY_FACTOR = 1.02;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class MatchingServiceError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'MatchingServiceError';
    this.code = code;
  }
}

export class MatchingRequestNotFoundError extends MatchingServiceError {
  constructor(requestId: string) {
    super('REQUEST_NOT_FOUND', `Blood request not found: ${requestId}`);
    this.name = 'MatchingRequestNotFoundError';
  }
}

export class MatchingRequestNotOpenError extends MatchingServiceError {
  status: RequestStatus;

  constructor(requestId: string, status: RequestStatus) {
    super(
      'REQUEST_NOT_OPEN',
      `Blood request ${requestId} is not OPEN (current status: ${status}).`
    );
    this.name = 'MatchingRequestNotOpenError';
    this.status = status;
  }
}

export class MatchingRequestingOrganizationIneligibleError extends MatchingServiceError {
  organizationId: string;
  reason: 'NOT_VERIFIED' | 'ARCHIVED';

  constructor(organizationId: string, reason: 'NOT_VERIFIED' | 'ARCHIVED') {
    super(
      'REQUESTING_ORG_INELIGIBLE',
      `Requesting organization ${organizationId} is not eligible for matching (${reason}).`
    );
    this.name = 'MatchingRequestingOrganizationIneligibleError';
    this.organizationId = organizationId;
    this.reason = reason;
  }
}

export class InvalidMatchingOptionsError extends MatchingServiceError {
  constructor(message: string) {
    super('INVALID_MATCHING_OPTIONS', message);
    this.name = 'InvalidMatchingOptionsError';
  }
}

export class MatchingNotImplementedError extends MatchingServiceError {
  round: number;

  constructor(round: number, message: string) {
    super('ROUND_NOT_IMPLEMENTED', message);
    this.name = 'MatchingNotImplementedError';
    this.round = round;
  }
}

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

interface RawOrgStockRow {
  organizationId: string;
  name: string;
  wilayaCode: number;
  distanceKm: number;
  bloodType: BloodType;
  unitsAvailable: number;
  updatedAt: Date;
  isStale: boolean;
}

interface RawDonorRow {
  userId: string;
  bloodType: BloodType;
  distanceKm: number;
}

/**
 * Compute a safe latitude/longitude bounding box in Node.js before running
 * PostgreSQL `calculate_distance_km` so B-Tree `(lat, lng)` indexes can pre-filter
 * candidates without false negatives at the circle perimeter.
 */
export function computeBoundingBox(
  originLat: number,
  originLng: number,
  radiusKm: number
): BoundingBox {
  const effectiveKm = radiusKm * BOUNDING_BOX_SAFETY_FACTOR;
  const deltaLat = effectiveKm / KM_PER_DEGREE_LAT;
  const minLat = originLat - deltaLat;
  const maxLat = originLat + deltaLat;

  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  // Use the smallest cosine across [minLat, maxLat] so wider boxes at higher
  // latitudes remain guaranteed to enclose the full Haversine circle.
  const minCosLat = Math.min(
    Math.cos(toRad(minLat)),
    Math.cos(toRad(maxLat)),
    Math.cos(toRad(originLat))
  );

  const deltaLng =
    minCosLat > 1e-6
      ? effectiveKm / (KM_PER_DEGREE_LNG_AT_EQUATOR * minCosLat)
      : 180;

  return {
    minLat,
    maxLat,
    minLng: originLng - deltaLng,
    maxLng: originLng + deltaLng,
  };
}

function parseRadiusSetting(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_MATCHING_RADIUS_KM) {
    return fallback;
  }
  return parsed;
}

function validateQueryOptions(options?: MatchingQueryOptions): void {
  if (!options) return;

  if (options.round !== undefined) {
    if (
      !Number.isInteger(options.round) ||
      options.round < 1 ||
      options.round > 4
    ) {
      throw new InvalidMatchingOptionsError(
        `Invalid matching round: ${String(options.round)}. Round must be an integer between 1 and 4.`
      );
    }
  }

  if (options.radiusKm !== undefined) {
    if (
      typeof options.radiusKm !== 'number' ||
      !Number.isFinite(options.radiusKm) ||
      options.radiusKm <= 0 ||
      options.radiusKm > MAX_MATCHING_RADIUS_KM
    ) {
      throw new InvalidMatchingOptionsError(
        `Invalid matching radiusKm: ${String(options.radiusKm)}. Must be a finite number > 0 and <= ${MAX_MATCHING_RADIUS_KM}.`
      );
    }
  }
}

function parseMinDaysBetweenDonations(raw: string | undefined): number {
  if (!raw) return DEFAULT_MIN_DAYS_BETWEEN_DONATIONS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return DEFAULT_MIN_DAYS_BETWEEN_DONATIONS;
  }
  return parsed;
}

export async function getMinDaysBetweenDonations(
  db: MatchingDbClient = prisma
): Promise<number> {
  const setting = await db.appSetting.findUnique({
    where: { key: 'min_days_between_donations' },
    select: { value: true },
  });
  return parseMinDaysBetweenDonations(setting?.value);
}

/**
 * Shared PostgreSQL UTC date (`(NOW() AT TIME ZONE 'UTC')::date`) donation-interval
 * check reused across Step 6 matching and Step 7A donor acceptance validation.
 */
export async function isDonorIntervalEligible(
  db: MatchingDbClient,
  donorUserId: string,
  minDays: number
): Promise<boolean> {
  const rows = await db.$queryRaw<Array<{ eligible: boolean }>>`
    SELECT (
      d."last_donation_date" IS NULL
      OR d."last_donation_date" <= (${SQL_UTC_TODAY} - ${minDays}::int)
    ) AS "eligible"
    FROM "donors" d
    WHERE d."user_id" = ${donorUserId}::uuid
  `;
  return Boolean(rows[0]?.eligible);
}

/**
 * Find eligible matching organizations (with positive compatible net blood stock
 * after subtracting active unexpired `RESERVED` offers) and eligible available
 * donors for an OPEN blood request.
 *
 * - Rounds 1 & 2: Radial geographic search (20 km / 50 km defaults).
 * - Round 3: Same wilaya + `wilaya_neighbors` rows when populated; otherwise
 *   falls back cleanly to wider radial search (`round_3_radius_km` / 100 km)
 *   for wilayas not yet populated in `wilaya_neighbors`.
 * - Round 4 (Decision 5): Nationwide organizations ONLY (`donors: []`).
 */
export async function findMatchesForRequest(
  requestId: string,
  options?: MatchingQueryOptions,
  db: MatchingDbClient = prisma
): Promise<MatchingResult> {
  if (!UUID_REGEX.test(requestId)) {
    throw new InvalidMatchingOptionsError(
      `Invalid blood request UUID: ${requestId}`
    );
  }

  validateQueryOptions(options);

  const request = await db.bloodRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      organizationId: true,
      bloodType: true,
      compatibilityMode: true,
      status: true,
      currentRound: true,
      currentRadiusKm: true,
      organization: {
        select: {
          lat: true,
          lng: true,
          wilayaCode: true,
          isVerified: true,
          archivedAt: true,
        },
      },
    },
  });

  if (!request) {
    throw new MatchingRequestNotFoundError(requestId);
  }

  if (request.status !== RequestStatus.OPEN) {
    throw new MatchingRequestNotOpenError(request.id, request.status);
  }

  if (!request.organization.isVerified || request.organization.archivedAt !== null) {
    throw new MatchingRequestingOrganizationIneligibleError(
      request.organizationId,
      request.organization.archivedAt !== null ? 'ARCHIVED' : 'NOT_VERIFIED'
    );
  }

  const effectiveRound = options?.round ?? request.currentRound;

  if (
    !Number.isInteger(effectiveRound) ||
    effectiveRound < 1 ||
    effectiveRound > 4
  ) {
    throw new InvalidMatchingOptionsError(
      `Invalid request round: ${String(effectiveRound)}.`
    );
  }

  type SpatialMode = 'RADIUS' | 'WILAYAS' | 'NATIONWIDE';
  let spatialMode: SpatialMode = 'RADIUS';
  let resultRadiusKm: number | null = null;
  let bbox: BoundingBox | null = null;
  let targetWilayaCodes: number[] = [];
  const includeDonors = effectiveRound !== 4;

  if (effectiveRound === 1 || effectiveRound === 2) {
    const effectiveRadiusKm = options?.radiusKm ?? request.currentRadiusKm;
    if (
      typeof effectiveRadiusKm !== 'number' ||
      !Number.isFinite(effectiveRadiusKm) ||
      effectiveRadiusKm <= 0 ||
      effectiveRadiusKm > MAX_MATCHING_RADIUS_KM
    ) {
      throw new InvalidMatchingOptionsError(
        `Invalid effective radiusKm: ${String(effectiveRadiusKm)}. Must be > 0 and <= ${MAX_MATCHING_RADIUS_KM}.`
      );
    }
    spatialMode = 'RADIUS';
    resultRadiusKm = effectiveRadiusKm;
    bbox = computeBoundingBox(
      request.organization.lat,
      request.organization.lng,
      effectiveRadiusKm
    );
  } else if (effectiveRound === 3) {
    const neighborRows = await db.wilayaNeighbor.findMany({
      where: { wilayaCode: request.organization.wilayaCode },
      select: { neighborCode: true },
    });

    if (neighborRows.length > 0 && options?.radiusKm === undefined) {
      spatialMode = 'WILAYAS';
      resultRadiusKm = null;
      const codeSet = new Set<number>([
        request.organization.wilayaCode,
        ...neighborRows.map((n) => n.neighborCode),
      ]);
      targetWilayaCodes = Array.from(codeSet);
    } else {
      let fallbackRadius = options?.radiusKm;
      if (fallbackRadius === undefined) {
        const round3Setting = await db.appSetting.findUnique({
          where: { key: 'round_3_radius_km' },
          select: { value: true },
        });
        fallbackRadius = parseRadiusSetting(
          round3Setting?.value,
          DEFAULT_ROUND_3_FALLBACK_RADIUS_KM
        );
      }
      spatialMode = 'RADIUS';
      resultRadiusKm = fallbackRadius;
      bbox = computeBoundingBox(
        request.organization.lat,
        request.organization.lng,
        fallbackRadius
      );
    }
  } else {
    // Round 4 (Decision 5): Nationwide organizations ONLY, zero donors.
    spatialMode = 'NATIONWIDE';
    resultRadiusKm = null;
  }

  const compatibleTypes = [
    ...getCompatibleDonorBloodTypes(
      request.bloodType,
      request.compatibilityMode as CompatibilityMode
    ),
  ];

  const minDonationIntervalDays = includeDonors
    ? await getMinDaysBetweenDonations(db)
    : DEFAULT_MIN_DAYS_BETWEEN_DONATIONS;

  const orgSpatialFilter =
    spatialMode === 'NATIONWIDE'
      ? Prisma.empty
      : spatialMode === 'WILAYAS'
      ? Prisma.sql`AND o."wilaya_code" = ANY(${targetWilayaCodes}::int[])`
      : Prisma.sql`
          AND o."lat" BETWEEN ${bbox!.minLat}::double precision AND ${bbox!.maxLat}::double precision
          AND o."lng" BETWEEN ${bbox!.minLng}::double precision AND ${bbox!.maxLng}::double precision
          AND calculate_distance_km(
            ${request.organization.lat}::double precision,
            ${request.organization.lng}::double precision,
            o."lat",
            o."lng"
          ) <= ${resultRadiusKm!}::double precision
        `;

  const donorSpatialFilter =
    spatialMode === 'WILAYAS'
      ? Prisma.sql`AND d."wilaya_code" = ANY(${targetWilayaCodes}::int[])`
      : spatialMode === 'RADIUS'
      ? Prisma.sql`
          AND d."lat" BETWEEN ${bbox!.minLat}::double precision AND ${bbox!.maxLat}::double precision
          AND d."lng" BETWEEN ${bbox!.minLng}::double precision AND ${bbox!.maxLng}::double precision
          AND calculate_distance_km(
            ${request.organization.lat}::double precision,
            ${request.organization.lng}::double precision,
            d."lat",
            d."lng"
          ) <= ${resultRadiusKm!}::double precision
        `
      : Prisma.empty;

  const runOrgQuery = () =>
    db.$queryRaw<RawOrgStockRow[]>`
      SELECT
        o."id" AS "organizationId",
        o."name" AS "name",
        o."wilaya_code" AS "wilayaCode",
        calculate_distance_km(
          ${request.organization.lat}::double precision,
          ${request.organization.lng}::double precision,
          o."lat",
          o."lng"
        ) AS "distanceKm",
        bs."blood_type" AS "bloodType",
        (bs."units_available" - COALESCE(reserved."reserved_units", 0))::int AS "unitsAvailable",
        bs."updated_at" AS "updatedAt",
        (bs."updated_at" < (${SQL_UTC_NOW} - make_interval(days => ${STOCK_STALE_DAYS}::int))) AS "isStale"
      FROM "organizations" o
      INNER JOIN "blood_stock" bs
        ON bs."organization_id" = o."id"
      LEFT JOIN (
        SELECT
          "organization_id",
          "blood_type",
          COALESCE(SUM("units_offered"), 0)::int AS "reserved_units"
        FROM "org_responses"
        WHERE "status" = 'RESERVED'::"OrgResponseStatus"
          AND "expires_at" > ${SQL_UTC_NOW}
        GROUP BY "organization_id", "blood_type"
      ) reserved
        ON reserved."organization_id" = bs."organization_id"
        AND reserved."blood_type" = bs."blood_type"
      WHERE o."id" <> ${request.organizationId}::uuid
        AND o."is_verified" = TRUE
        AND o."archived_at" IS NULL
        AND bs."blood_type" = ANY(${compatibleTypes}::"BloodType"[])
        AND (bs."units_available" - COALESCE(reserved."reserved_units", 0)) > 0
        ${orgSpatialFilter}
        AND NOT EXISTS (
          SELECT 1
          FROM "request_alerts" ra
          WHERE ra."request_id" = ${request.id}::uuid
            AND ra."recipient_type" = 'ORGANIZATION'::"RecipientType"
            AND ra."recipient_id" = o."id"
        )
        AND NOT EXISTS (
          SELECT 1
          FROM "org_responses" r
          WHERE r."request_id" = ${request.id}::uuid
            AND r."organization_id" = o."id"
        )
      ORDER BY
        "distanceKm" ASC,
        (bs."blood_type" = ${request.bloodType}::"BloodType") DESC,
        o."id" ASC
    `;

  const runDonorQuery = () =>
    db.$queryRaw<RawDonorRow[]>`
      SELECT
        d."user_id" AS "userId",
        d."blood_type" AS "bloodType",
        calculate_distance_km(
          ${request.organization.lat}::double precision,
          ${request.organization.lng}::double precision,
          d."lat",
          d."lng"
        ) AS "distanceKm"
      FROM "donors" d
      INNER JOIN "users" u
        ON u."id" = d."user_id"
      WHERE u."role" = 'DONOR'::"Role"
        AND d."is_available" = TRUE
        AND d."blood_type" = ANY(${compatibleTypes}::"BloodType"[])
        AND (
          d."last_donation_date" IS NULL
          OR d."last_donation_date" <= (${SQL_UTC_TODAY} - ${minDonationIntervalDays}::int)
        )
        ${donorSpatialFilter}
        AND NOT EXISTS (
          SELECT 1
          FROM "request_alerts" ra
          WHERE ra."request_id" = ${request.id}::uuid
            AND ra."recipient_type" = 'DONOR'::"RecipientType"
            AND ra."recipient_id" = d."user_id"
        )
        AND NOT EXISTS (
          SELECT 1
          FROM "donor_responses" dr
          WHERE dr."request_id" = ${request.id}::uuid
            AND dr."donor_id" = d."user_id"
        )
      ORDER BY
        "distanceKm" ASC,
        (d."blood_type" = ${request.bloodType}::"BloodType") DESC,
        d."user_id" ASC
    `;

  const [rawOrgRows, rawDonorRows] = includeDonors
    ? db === prisma
      ? await Promise.all([runOrgQuery(), runDonorQuery()])
      : [await runOrgQuery(), await runDonorQuery()]
    : [await runOrgQuery(), [] as RawDonorRow[]];

  const orgMap = new Map<string, MatchedOrganization>();
  for (const row of rawOrgRows) {
    let orgEntry = orgMap.get(row.organizationId);
    if (!orgEntry) {
      orgEntry = {
        organizationId: row.organizationId,
        name: row.name,
        wilayaCode: Number(row.wilayaCode),
        distanceKm: Number(row.distanceKm),
        stock: [],
      };
      orgMap.set(row.organizationId, orgEntry);
    }

    orgEntry.stock.push({
      bloodType: row.bloodType,
      unitsAvailable: Number(row.unitsAvailable),
      updatedAt: new Date(row.updatedAt),
      isStale: Boolean(row.isStale),
      isExactMatch: isExactBloodTypeMatch(request.bloodType, row.bloodType),
    });
  }

  const organizations: MatchedOrganization[] = Array.from(orgMap.values()).map(
    (org) => ({
      ...org,
      stock: [...org.stock].sort((a, b) => {
        if (a.isExactMatch !== b.isExactMatch) {
          return a.isExactMatch ? -1 : 1;
        }
        return a.bloodType.localeCompare(b.bloodType);
      }),
    })
  );

  organizations.sort((a, b) => {
    if (a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    const aHasExact = a.stock.some((s) => s.isExactMatch);
    const bHasExact = b.stock.some((s) => s.isExactMatch);
    if (aHasExact !== bHasExact) {
      return aHasExact ? -1 : 1;
    }
    return a.organizationId.localeCompare(b.organizationId);
  });

  const donors: MatchedDonor[] = rawDonorRows.map((row) => ({
    userId: row.userId,
    bloodType: row.bloodType,
    distanceKm: Number(row.distanceKm),
    isExactMatch: isExactBloodTypeMatch(request.bloodType, row.bloodType),
  }));

  donors.sort((a, b) => {
    if (a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.isExactMatch !== b.isExactMatch) {
      return a.isExactMatch ? -1 : 1;
    }
    return a.userId.localeCompare(b.userId);
  });

  return {
    requestId: request.id,
    round: effectiveRound,
    radiusKm: resultRadiusKm,
    organizations,
    donors,
  };
}
