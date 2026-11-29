import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import {
  Boxes,
  RefreshCw,
  Plus,
  Minus,
  SlidersHorizontal,
  Loader2,
  CheckCircle2,
  Inbox,
} from 'lucide-react';
import type { BloodType, Role } from '../../types/auth';
import type {
  StockItem,
  StockThresholds,
  UpdateStockPayload,
} from '../../types/stock';
import { fetchStock, updateStock } from '../../lib/stockApi';
import { toArabicError } from '../../lib/errors';
import {
  formatDateTime,
  formatRelativeTime,
  formatUnits,
} from '../../lib/formatters';
import {
  Alert,
  BloodTypeLabel,
  Button,
  Card,
  CardContent,
  formatBloodType,
} from '../ui';
import {
  StockFooterNotes,
  StockSkeleton,
  StockStatusBadge,
  StockSummaryCards,
} from './StockReadOnlyTable';
import { StockAdjustDialog } from './StockAdjustDialog';
import {
  computeStockSummary,
  getStockStatus,
  isRecorded,
  sortStockItems,
} from './stockHelpers';

const DEFAULT_THRESHOLDS: StockThresholds = { critical: 2, low: 5 };
const DEFAULT_STALE_DAYS = 7;
const VISIBILITY_REFETCH_MIN_MS = 30_000;

export interface StockPanelProps {
  organizationId: string;
  userRole: Role;
}

export const StockPanel: FC<StockPanelProps> = ({ organizationId, userRole }) => {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [thresholds, setThresholds] = useState<StockThresholds>(DEFAULT_THRESHOLDS);
  const [staleDays, setStaleDays] = useState<number>(DEFAULT_STALE_DAYS);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    bloodType: BloodType;
    units: number;
  } | null>(null);

  const [busyBloodType, setBusyBloodType] = useState<BloodType | null>(null);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const lastFetchedAtRef = useRef<number>(0);
  const statusTimerRef = useRef<number | null>(null);

  const canSet = userRole === 'ORG_MANAGER';

  const loadStock = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const res = await fetchStock(organizationId);
        setStock(sortStockItems(res.stock || []));
        setThresholds(res.thresholds || DEFAULT_THRESHOLDS);
        setStaleDays(res.staleDays ?? DEFAULT_STALE_DAYS);
        lastFetchedAtRef.current = Date.now();
      } catch (err: any) {
        if (err?.handled) return;
        setLoadError(
          toArabicError(err, 'تعذر تحميل بيانات المخزون، يرجى المحاولة مجددًا.')
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [organizationId]
  );

  useEffect(() => {
    loadStock('initial');
  }, [loadStock]);

  // Refetch on tab focus if at least 30 seconds passed since last fetch
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchedAtRef.current < VISIBILITY_REFETCH_MIN_MS) return;
      loadStock('refresh');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadStock]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const showSuccessFeedback = (bloodType: BloodType, units: number) => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setStatusMessage({ bloodType, units });
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 5000);
  };

  const applyServerStockItem = (updatedItem: StockItem) => {
    setStock((prev) => {
      const exists = prev.some((s) => s.bloodType === updatedItem.bloodType);
      const next = exists
        ? prev.map((s) => (s.bloodType === updatedItem.bloodType ? updatedItem : s))
        : [...prev, updatedItem];
      return sortStockItems(next);
    });
  };

  const handleQuickDelta = async (bloodType: BloodType, delta: 1 | -1) => {
    if (busyBloodType) return;
    setMutationError(null);
    setBusyBloodType(bloodType);

    try {
      const res = await updateStock(organizationId, bloodType, {
        mode: 'delta',
        value: delta,
      });
      applyServerStockItem(res.stockItem);
      showSuccessFeedback(res.stockItem.bloodType, res.stockItem.unitsAvailable);
    } catch (err: any) {
      if (err?.handled) return;
      setMutationError(
        toArabicError(err, 'تعذر تحديث رصيد المخزون، يرجى المحاولة مجددًا.')
      );
    } finally {
      setBusyBloodType(null);
    }
  };

  const handleDialogSubmit = async (payload: UpdateStockPayload) => {
    if (!editingItem || busyBloodType) return;
    setDialogError(null);
    setMutationError(null);
    setBusyBloodType(editingItem.bloodType);

    try {
      const res = await updateStock(
        organizationId,
        editingItem.bloodType,
        payload
      );
      applyServerStockItem(res.stockItem);
      showSuccessFeedback(res.stockItem.bloodType, res.stockItem.unitsAvailable);
      setEditingItem(null);
    } catch (err: any) {
      if (err?.handled) return;
      const msg = toArabicError(
        err,
        'تعذر تحديث رصيد المخزون، يرجى المحاولة مجددًا.'
      );
      setDialogError(msg);
    } finally {
      setBusyBloodType(null);
    }
  };

  const orderedStock = sortStockItems(stock);
  const summary = computeStockSummary(orderedStock, thresholds, staleDays);

  return (
    <Card className="bg-surface border-border-subtle shadow-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h3 className="text-lg font-bold text-ink flex items-center gap-2">
            <Boxes className="w-5 h-5 text-secondary-700 shrink-0" />
            <span>إدارة مخزون الدم</span>
          </h3>
          <p className="text-xs sm:text-sm text-ink-helper leading-relaxed">
            متابعة وتحديث أرصدة الفصائل الثماني داخل المؤسسة بشكل فوري
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => loadStock('refresh')}
          disabled={isLoading || isRefreshing}
          className="min-h-[44px] self-start sm:self-auto shrink-0"
          icon={
            <RefreshCw
              className={`w-4 h-4 ${isRefreshing ? 'motion-safe:animate-spin' : ''}`}
            />
          }
        >
          {isRefreshing ? 'جاري التحديث...' : 'تحديث'}
        </Button>
      </div>

      <CardContent className="p-5 sm:p-6 space-y-5">
        {/* Live feedback region */}
        <div role="status" aria-live="polite" className="min-h-0">
          {statusMessage && (
            <div className="p-3.5 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-success-500 shrink-0" />
              <span>
                تم تحديث رصيد{' '}
                <BloodTypeLabel value={statusMessage.bloodType} /> إلى{' '}
                {formatUnits(statusMessage.units)}
              </span>
            </div>
          )}
        </div>

        {/* Mutation error banner */}
        {mutationError && (
          <Alert variant="danger" className="break-words [overflow-wrap:anywhere]">
            {mutationError}
          </Alert>
        )}

        {isLoading ? (
          <StockSkeleton />
        ) : loadError ? (
          <Alert variant="danger" title="تعذر تحميل بيانات المخزون">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
              <p className="text-xs break-words [overflow-wrap:anywhere]">{loadError}</p>
              <Button
                size="md"
                variant="outline"
                onClick={() => loadStock('initial')}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                إعادة المحاولة
              </Button>
            </div>
          </Alert>
        ) : orderedStock.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-app border border-dashed border-border-subtle space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-surface border border-border-subtle text-ink-muted flex items-center justify-center mx-auto">
              <Inbox className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-ink">
              لا توجد بيانات مخزون متاحة حاليًا.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Empty recorded stock info banner OR stale warning */}
            {summary.recordedCount === 0 ? (
              <Alert variant="info">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-semibold">
                      لم تُسجَّل أرصدة مؤسستك بعد. ابدأ بإدخال رصيد كل فصيلة.
                    </p>
                    {canSet && (
                      <p className="text-xs">
                        يمكنك استعمال الجرد التصحيحي لإدخال الرصيد الحالي.
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setDialogError(null);
                      setMutationError(null);
                      setEditingItem(orderedStock[0]);
                    }}
                    className="shrink-0 self-start sm:self-center"
                  >
                    تسجيل الأرصدة
                  </Button>
                </div>
              </Alert>
            ) : summary.isStale ? (
              <Alert variant="warning">
                لم يُحدَّث هذا الرصيد منذ فترة، وقد لا يعكس الوضع الحالي.
              </Alert>
            ) : null}

            {/* 3 Summary Cards */}
            <StockSummaryCards
              totalUnits={summary.totalUnits}
              recordedCount={summary.recordedCount}
              criticalCount={summary.criticalCount}
              latestUpdatedAt={summary.latestUpdatedAt}
            />

            {/* Desktop Table */}
            <div className="hidden md:block border border-border-subtle rounded-2xl overflow-hidden">
              <table className="w-full text-start text-sm border-collapse">
                <thead className="bg-app border-b border-border-subtle text-xs font-semibold text-ink-muted">
                  <tr>
                    <th className="py-3.5 px-4 text-start">الفصيلة</th>
                    <th className="py-3.5 px-4 text-start">الرصيد (وحدات)</th>
                    <th className="py-3.5 px-4 text-start">الحالة</th>
                    <th className="py-3.5 px-4 text-start">آخر تحديث</th>
                    <th className="py-3.5 px-4 text-end">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider bg-surface">
                  {orderedStock.map((item) => {
                    const recorded = isRecorded(item);
                    const statusLevel = getStockStatus(item, thresholds);
                    const isRowBusy = busyBloodType === item.bloodType;
                    const isDecrementDisabled =
                      isRowBusy ||
                      busyBloodType !== null ||
                      !recorded ||
                      item.unitsAvailable <= 0;
                    const isActionDisabled = isRowBusy || busyBloodType !== null;
                    const bloodSymbol = formatBloodType(item.bloodType);

                    return (
                      <tr
                        key={item.bloodType}
                        className="hover:bg-app/60 transition-colors"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <BloodTypeLabel
                            value={item.bloodType}
                            showBadge
                            variant="soft"
                            size="md"
                          />
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {recorded ? (
                            <>
                              <span
                                className="text-2xl font-bold text-ink"
                                aria-hidden="true"
                              >
                                {item.unitsAvailable}
                              </span>
                              <span className="sr-only">
                                {formatUnits(item.unitsAvailable)}
                              </span>
                            </>
                          ) : (
                            <>
                              <span
                                className="text-2xl font-bold text-ink-muted"
                                aria-hidden="true"
                              >
                                —
                              </span>
                              <span className="sr-only">غير مسجّل</span>
                            </>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StockStatusBadge level={statusLevel} />
                        </td>
                        <td className="py-3.5 px-4 text-xs text-ink-helper whitespace-nowrap">
                          {recorded && item.updatedAt ? (
                            <span title={formatDateTime(item.updatedAt)}>
                              {formatRelativeTime(item.updatedAt)}
                            </span>
                          ) : (
                            <span>—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            {isRowBusy && (
                              <Loader2
                                className="w-4 h-4 text-secondary-700 motion-safe:animate-spin"
                                aria-hidden="true"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => handleQuickDelta(item.bloodType, 1)}
                              disabled={isActionDisabled}
                              aria-label={`زيادة وحدة واحدة لفصيلة ${bloodSymbol}`}
                              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-secondary-200 bg-secondary-50 text-secondary-700 hover:bg-secondary-100 font-bold text-xs inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-50 disabled:pointer-events-none"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <bdi dir="ltr">1</bdi>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleQuickDelta(item.bloodType, -1)}
                              disabled={isDecrementDisabled}
                              aria-label={`إنقاص وحدة واحدة لفصيلة ${bloodSymbol}`}
                              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-border-subtle bg-surface text-ink hover:bg-surface-muted font-bold text-xs inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-50 disabled:pointer-events-none"
                            >
                              <Minus className="w-3.5 h-3.5" />
                              <bdi dir="ltr">1</bdi>
                            </button>

                            <Button
                              type="button"
                              variant="outline"
                              size="md"
                              onClick={() => {
                                setDialogError(null);
                                setEditingItem(item);
                              }}
                              disabled={isActionDisabled}
                              aria-label={`تعديل رصيد فصيلة ${bloodSymbol}`}
                              className="min-h-[44px] px-3 text-xs"
                              icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                            >
                              تعديل
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="block md:hidden space-y-3">
              {orderedStock.map((item) => {
                const recorded = isRecorded(item);
                const statusLevel = getStockStatus(item, thresholds);
                const isRowBusy = busyBloodType === item.bloodType;
                const isDecrementDisabled =
                  isRowBusy ||
                  busyBloodType !== null ||
                  !recorded ||
                  item.unitsAvailable <= 0;
                const isActionDisabled = isRowBusy || busyBloodType !== null;
                const bloodSymbol = formatBloodType(item.bloodType);

                return (
                  <div
                    key={item.bloodType}
                    className="p-4 rounded-xl bg-surface border border-border-subtle space-y-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <BloodTypeLabel
                        value={item.bloodType}
                        showBadge
                        variant="soft"
                        size="md"
                      />
                      <StockStatusBadge level={statusLevel} />
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-ink-muted font-medium">
                        الرصيد (وحدات):
                      </span>
                      {recorded ? (
                        <>
                          <span
                            className="text-2xl font-bold text-ink"
                            aria-hidden="true"
                          >
                            {item.unitsAvailable}
                          </span>
                          <span className="sr-only">
                            {formatUnits(item.unitsAvailable)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span
                            className="text-2xl font-bold text-ink-muted"
                            aria-hidden="true"
                          >
                            —
                          </span>
                          <span className="sr-only">غير مسجّل</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-ink-helper">
                      <span>آخر تحديث:</span>
                      {recorded && item.updatedAt ? (
                        <span title={formatDateTime(item.updatedAt)}>
                          {formatRelativeTime(item.updatedAt)}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-border-divider flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickDelta(item.bloodType, 1)}
                        disabled={isActionDisabled}
                        aria-label={`زيادة وحدة واحدة لفصيلة ${bloodSymbol}`}
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-secondary-200 bg-secondary-50 text-secondary-700 hover:bg-secondary-100 font-bold text-xs inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {isRowBusy ? (
                          <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <bdi dir="ltr">1</bdi>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickDelta(item.bloodType, -1)}
                        disabled={isDecrementDisabled}
                        aria-label={`إنقاص وحدة واحدة لفصيلة ${bloodSymbol}`}
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-border-subtle bg-surface text-ink hover:bg-surface-muted font-bold text-xs inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-50 disabled:pointer-events-none"
                      >
                        <Minus className="w-3.5 h-3.5" />
                        <bdi dir="ltr">1</bdi>
                      </button>

                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => {
                          setDialogError(null);
                          setEditingItem(item);
                        }}
                        disabled={isActionDisabled}
                        aria-label={`تعديل رصيد فصيلة ${bloodSymbol}`}
                        className="flex-1 min-h-[44px] text-xs"
                        icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                      >
                        تعديل
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <StockFooterNotes thresholds={thresholds} />
          </div>
        )}
      </CardContent>

      <StockAdjustDialog
        isOpen={editingItem !== null}
        item={editingItem}
        canSet={canSet}
        isSubmitting={
          editingItem !== null && busyBloodType === editingItem.bloodType
        }
        serverError={dialogError}
        onClose={() => {
          setEditingItem(null);
          setDialogError(null);
        }}
        onSubmit={handleDialogSubmit}
      />
    </Card>
  );
};
