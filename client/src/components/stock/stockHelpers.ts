import { BLOOD_TYPE_ORDER, type StockItem, type StockThresholds } from '../../types/stock';

export type StockStatusLevel = 'unrecorded' | 'critical' | 'low' | 'abundant';

export interface StockSummaryStats {
  totalUnits: number;
  recordedCount: number;
  criticalCount: number;
  latestUpdatedAt: string | null;
  isStale: boolean;
}

export function sortStockItems(items: StockItem[]): StockItem[] {
  const orderIndex = new Map(BLOOD_TYPE_ORDER.map((bt, idx) => [bt, idx]));
  return [...items].sort(
    (a, b) => (orderIndex.get(a.bloodType) ?? 99) - (orderIndex.get(b.bloodType) ?? 99)
  );
}

/**
 * يُعدّ السجل مسجّلًا فعليًا في العرض إذا كان له تاريخ تحديث،
 * ولم يكن صفرًا مُهيّأً تلقائيًا بلا مستخدم (unitsAvailable === 0 && lastUpdatedByUserId === null).
 */
export function isRecorded(item: StockItem): boolean {
  return (
    item.updatedAt !== null &&
    !(item.unitsAvailable === 0 && item.lastUpdatedByUserId === null)
  );
}

export function getStockStatus(
  item: StockItem,
  thresholds: StockThresholds
): StockStatusLevel {
  if (!isRecorded(item)) {
    return 'unrecorded';
  }
  if (item.unitsAvailable <= thresholds.critical) {
    return 'critical';
  }
  if (item.unitsAvailable <= thresholds.low) {
    return 'low';
  }
  return 'abundant';
}

export function computeStockSummary(
  items: StockItem[],
  thresholds: StockThresholds,
  staleDays: number,
  nowMs: number = Date.now()
): StockSummaryStats {
  let totalUnits = 0;
  let recordedCount = 0;
  let criticalCount = 0;
  let latestTime = -1;
  let latestUpdatedAt: string | null = null;

  for (const item of items) {
    totalUnits += item.unitsAvailable;

    if (!isRecorded(item)) {
      continue;
    }

    recordedCount += 1;

    if (item.unitsAvailable <= thresholds.critical) {
      criticalCount += 1;
    }

    if (item.updatedAt) {
      const ts = new Date(item.updatedAt).getTime();
      if (!Number.isNaN(ts) && ts > latestTime) {
        latestTime = ts;
        latestUpdatedAt = item.updatedAt;
      }
    }
  }

  const staleThresholdMs = staleDays * 24 * 60 * 60 * 1000;
  const isStale =
    recordedCount > 0 &&
    latestUpdatedAt !== null &&
    nowMs - latestTime > staleThresholdMs;

  return {
    totalUnits,
    recordedCount,
    criticalCount,
    latestUpdatedAt,
    isStale,
  };
}
