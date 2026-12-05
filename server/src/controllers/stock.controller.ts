import { Request, Response, NextFunction } from 'express';
import { BloodType, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SQL_UTC_NOW } from '../lib/sqlTime.js';
import { UpdateStockInput } from '../schemas/stock.schemas.js';

export const ALL_BLOOD_TYPES: BloodType[] = [
  BloodType.A_POS,
  BloodType.A_NEG,
  BloodType.B_POS,
  BloodType.B_NEG,
  BloodType.AB_POS,
  BloodType.AB_NEG,
  BloodType.O_POS,
  BloodType.O_NEG,
];

// Reviewable platform default thresholds (used as fallback if app_settings rows are absent)
export const DEFAULT_STOCK_CRITICAL_THRESHOLD = 2;
export const DEFAULT_STOCK_LOW_THRESHOLD = 5;
export const STOCK_STALE_DAYS = 7;

const INSUFFICIENT_STOCK_MESSAGE = 'الرصيد المتاح لا يكفي لتنفيذ هذه العملية';
const ORG_ARCHIVED_MESSAGE = 'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.';
const ORG_PENDING_MESSAGE =
  'المؤسسة قيد التدقيق الإداري ولم يتم اعتمادها بعد. لا يمكن تعديل المخزون قبل التوثيق.';
const ORG_SUSPENDED_MESSAGE =
  'تم تعليق توثيق هذه المؤسسة. المخزون متاح للقراءة فقط ولا يمكن تعديله.';

interface StockMutationRow {
  id: string;
  organizationId: string;
  bloodType: BloodType;
  unitsAvailable: number;
  lastUpdatedByUserId: string | null;
  updatedAt: Date;
}

class InsufficientStockError extends Error {
  constructor() {
    super(INSUFFICIENT_STOCK_MESSAGE);
    this.name = 'InsufficientStockError';
  }
}

function parseThresholdValue(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return fallback;
  }
  return parsed;
}

async function getStockThresholds(): Promise<{ critical: number; low: number }> {
  const settings = await prisma.appSetting.findMany({
    where: {
      key: { in: ['stock_critical_threshold', 'stock_low_threshold'] },
    },
    select: { key: true, value: true },
  });

  const map = new Map(settings.map((s) => [s.key, s.value]));
  const critical = parseThresholdValue(
    map.get('stock_critical_threshold'),
    DEFAULT_STOCK_CRITICAL_THRESHOLD
  );
  const low = parseThresholdValue(
    map.get('stock_low_threshold'),
    DEFAULT_STOCK_LOW_THRESHOLD
  );

  return {
    critical,
    low: low >= critical ? low : Math.max(critical, DEFAULT_STOCK_LOW_THRESHOLD),
  };
}

/**
 * Middleware: Allow stock reading only for SUPER_ADMIN or members of the target organization.
 */
export const authorizeStockRead = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const isSuperAdmin = req.user.role === Role.SUPER_ADMIN;
  const isOwnOrgMember =
    (req.user.role === Role.ORG_MANAGER || req.user.role === Role.ORG_STAFF) &&
    req.user.organizationId === req.params.id;

  if (!isSuperAdmin && !isOwnOrgMember) {
    res.status(403).json({
      error: 'ليس لديك الصلاحية للاطلاع على مخزون هذه المؤسسة.',
    });
    return;
  }

  next();
};

/**
 * Middleware: Allow stock mutation only for ORG_MANAGER or ORG_STAFF of the target organization.
 * SUPER_ADMIN (read-only) and DONOR are rejected with 403 before payload validation.
 */
export const authorizeStockWrite = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (req.user.role !== Role.ORG_MANAGER && req.user.role !== Role.ORG_STAFF) {
    res.status(403).json({
      error: 'تعديل المخزون مقتصر على مدير المؤسسة وطاقمها الطبي.',
    });
    return;
  }

  if (req.user.organizationId !== req.params.id) {
    res.status(403).json({
      error: 'غير مصرح لك بتعديل مخزون مؤسسة أخرى.',
    });
    return;
  }

  next();
};

/**
 * GET /api/organizations/:id/stock
 * Returns normalized 8-blood-type stock list, platform thresholds, and stale days threshold.
 */
export const getOrganizationStock = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { id } = req.params;
  const isSuperAdmin = req.user?.role === Role.SUPER_ADMIN;

  const org = await prisma.organization.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      type: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  if (!org) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  if (org.archivedAt && !isSuperAdmin) {
    res.status(403).json({
      code: 'ORG_ARCHIVED',
      message: ORG_ARCHIVED_MESSAGE,
      error: ORG_ARCHIVED_MESSAGE,
    });
    return;
  }

  if (!org.isVerified && !org.suspendedAt && !isSuperAdmin) {
    res.status(403).json({
      code: 'ORG_PENDING_VERIFICATION',
      error: ORG_PENDING_MESSAGE,
    });
    return;
  }

  const [rows, thresholds] = await Promise.all([
    prisma.bloodStock.findMany({
      where: { organizationId: id },
      select: {
        id: true,
        organizationId: true,
        bloodType: true,
        unitsAvailable: true,
        lastUpdatedByUserId: true,
        updatedAt: true,
        lastUpdatedBy: {
          select: { email: true },
        },
      },
    }),
    getStockThresholds(),
  ]);

  const rowMap = new Map(rows.map((row) => [row.bloodType, row]));

  const stock = ALL_BLOOD_TYPES.map((bloodType) => {
    const existing = rowMap.get(bloodType);
    return {
      id: existing?.id ?? null,
      organizationId: id,
      bloodType,
      unitsAvailable: existing?.unitsAvailable ?? 0,
      lastUpdatedByUserId: existing?.lastUpdatedByUserId ?? null,
      lastUpdatedByEmail: existing?.lastUpdatedBy?.email ?? null,
      updatedAt: existing?.updatedAt ?? null,
    };
  });

  res.json({
    organization: org,
    thresholds,
    staleDays: STOCK_STALE_DAYS,
    stock,
  });
};

/**
 * PATCH /api/organizations/:id/stock/:bloodType
 * Atomically adjusts stock (mode: 'delta' | 'set') and records an audit log inside the same transaction.
 */
export const updateOrganizationStock = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { id, bloodType } = req.params as { id: string; bloodType: BloodType };
  const { mode, value, reason } = req.body as UpdateStockInput;
  const actor = req.user!;

  if (mode === 'set' && actor.role !== Role.ORG_MANAGER) {
    res.status(403).json({
      error: 'الجرد التصحيحي للمخزون مقتصر على مدير المؤسسة فقط.',
    });
    return;
  }

  const org = await prisma.organization.findUnique({
    where: { id },
    select: {
      id: true,
      isVerified: true,
      suspendedAt: true,
      archivedAt: true,
    },
  });

  if (!org) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  if (org.archivedAt) {
    res.status(403).json({
      code: 'ORG_ARCHIVED',
      message: ORG_ARCHIVED_MESSAGE,
      error: ORG_ARCHIVED_MESSAGE,
    });
    return;
  }

  if (!org.isVerified) {
    if (org.suspendedAt) {
      res.status(403).json({
        code: 'ORG_SUSPENDED',
        error: ORG_SUSPENDED_MESSAGE,
      });
      return;
    }

    res.status(403).json({
      code: 'ORG_PENDING_VERIFICATION',
      error: ORG_PENDING_MESSAGE,
    });
    return;
  }

  try {
    const updatedRow = await prisma.$transaction(async (tx) => {
      let row: StockMutationRow;
      let oldUnits: number;
      let delta: number;
      let action: 'STOCK_INCREMENTED' | 'STOCK_DECREMENTED' | 'STOCK_SET';

      if (mode === 'delta' && value < 0) {
        const rows = await tx.$queryRaw<StockMutationRow[]>`
          UPDATE "blood_stock"
          SET "units_available" = "units_available" + ${value},
              "last_updated_by_user_id" = ${actor.userId}::uuid,
              "updated_at" = ${SQL_UTC_NOW}
          WHERE "organization_id" = ${id}::uuid
            AND "blood_type" = ${bloodType}::"BloodType"
            AND "units_available" + ${value} >= 0
          RETURNING
            "id",
            "organization_id" AS "organizationId",
            "blood_type" AS "bloodType",
            "units_available" AS "unitsAvailable",
            "last_updated_by_user_id" AS "lastUpdatedByUserId",
            "updated_at" AS "updatedAt"
        `;

        if (rows.length === 0) {
          throw new InsufficientStockError();
        }

        row = rows[0];
        oldUnits = row.unitsAvailable - value;
        delta = value;
        action = 'STOCK_DECREMENTED';
      } else if (mode === 'delta') {
        const rows = await tx.$queryRaw<StockMutationRow[]>`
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
            ${id}::uuid,
            ${bloodType}::"BloodType",
            ${value},
            ${actor.userId}::uuid,
            ${SQL_UTC_NOW}
          )
          ON CONFLICT ("organization_id", "blood_type")
          DO UPDATE SET
            "units_available" = "blood_stock"."units_available" + EXCLUDED."units_available",
            "last_updated_by_user_id" = EXCLUDED."last_updated_by_user_id",
            "updated_at" = ${SQL_UTC_NOW}
          RETURNING
            "id",
            "organization_id" AS "organizationId",
            "blood_type" AS "bloodType",
            "units_available" AS "unitsAvailable",
            "last_updated_by_user_id" AS "lastUpdatedByUserId",
            "updated_at" AS "updatedAt"
        `;

        row = rows[0];
        oldUnits = row.unitsAvailable - value;
        delta = value;
        action = 'STOCK_INCREMENTED';
      } else {
        let existingRows = await tx.$queryRaw<Array<{ unitsAvailable: number }>>`
          SELECT "units_available" AS "unitsAvailable"
          FROM "blood_stock"
          WHERE "organization_id" = ${id}::uuid
            AND "blood_type" = ${bloodType}::"BloodType"
          FOR UPDATE
        `;

        if (existingRows.length === 0) {
          await tx.$executeRaw`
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
              ${id}::uuid,
              ${bloodType}::"BloodType",
              0,
              ${actor.userId}::uuid,
              ${SQL_UTC_NOW}
            )
            ON CONFLICT ("organization_id", "blood_type") DO NOTHING
          `;

          existingRows = await tx.$queryRaw<Array<{ unitsAvailable: number }>>`
            SELECT "units_available" AS "unitsAvailable"
            FROM "blood_stock"
            WHERE "organization_id" = ${id}::uuid
              AND "blood_type" = ${bloodType}::"BloodType"
            FOR UPDATE
          `;
        }

        oldUnits = existingRows[0]?.unitsAvailable ?? 0;

        const rows = await tx.$queryRaw<StockMutationRow[]>`
          UPDATE "blood_stock"
          SET "units_available" = ${value},
              "last_updated_by_user_id" = ${actor.userId}::uuid,
              "updated_at" = ${SQL_UTC_NOW}
          WHERE "organization_id" = ${id}::uuid
            AND "blood_type" = ${bloodType}::"BloodType"
          RETURNING
            "id",
            "organization_id" AS "organizationId",
            "blood_type" AS "bloodType",
            "units_available" AS "unitsAvailable",
            "last_updated_by_user_id" AS "lastUpdatedByUserId",
            "updated_at" AS "updatedAt"
        `;

        row = rows[0];
        delta = row.unitsAvailable - oldUnits;
        action = 'STOCK_SET';
      }

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          entityName: 'blood_stock',
          entityId: row.id,
          action,
          oldValues: {
            organizationId: id,
            bloodType,
            unitsAvailable: oldUnits,
          },
          newValues: {
            organizationId: id,
            bloodType,
            unitsAvailable: row.unitsAvailable,
            delta,
            ...(reason ? { reason } : {}),
          },
        },
      });

      return row;
    });

    res.json({
      message: 'تم تحديث رصيد المخزون بنجاح.',
      stockItem: {
        ...updatedRow,
        lastUpdatedByEmail: actor.email,
      },
    });
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      res.status(409).json({
        code: 'INSUFFICIENT_STOCK',
        error: INSUFFICIENT_STOCK_MESSAGE,
      });
      return;
    }
    throw err;
  }
};
