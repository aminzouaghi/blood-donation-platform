import type { FC } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  MinusCircle,
  Droplet,
  Clock,
  RefreshCw,
  Inbox,
} from 'lucide-react';
import type { StockItem, StockThresholds } from '../../types/stock';
import {
  formatUnits,
  formatRecordedBloodTypes,
  formatRelativeTime,
  formatDateTime,
} from '../../lib/formatters';
import { Alert, BloodTypeLabel, Button, Card } from '../ui';
import {
  computeStockSummary,
  getStockStatus,
  isRecorded,
  sortStockItems,
  type StockStatusLevel,
} from './stockHelpers';

export interface StockStatusBadgeProps {
  level: StockStatusLevel;
}

export const StockStatusBadge: FC<StockStatusBadgeProps> = ({ level }) => {
  const config: Record<
    StockStatusLevel,
    { label: string; className: string; icon: JSX.Element }
  > = {
    abundant: {
      label: 'متوفر',
      className: 'bg-secondary-50 text-secondary-700 border-secondary-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-secondary-700 shrink-0" />,
    },
    low: {
      label: 'منخفض',
      className: 'bg-warning-50 text-warning-800 border-warning-200',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-warning-800 shrink-0" />,
    },
    critical: {
      label: 'حرج',
      className: 'bg-danger-50 text-danger-700 border-danger-200',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-danger-700 shrink-0" />,
    },
    unrecorded: {
      label: 'لم يُسجَّل',
      className: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <MinusCircle className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
    },
  };

  const current = config[level];

  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap select-none ${current.className}`}
    >
      {current.icon}
      <span>{current.label}</span>
    </span>
  );
};

export interface StockSummaryCardsProps {
  totalUnits: number;
  recordedCount: number;
  criticalCount: number;
  latestUpdatedAt: string | null;
}

export const StockSummaryCards: FC<StockSummaryCardsProps> = ({
  totalUnits,
  recordedCount,
  criticalCount,
  latestUpdatedAt,
}) => {
  const hasRecorded = recordedCount > 0;
  const hasCritical = hasRecorded && criticalCount > 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="p-4 rounded-xl bg-app border border-border-subtle flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-xs font-medium text-ink-muted">
            إجمالي الوحدات
          </span>
          <span
            className="text-2xl font-bold text-ink block mt-0.5"
            aria-hidden="true"
          >
            {totalUnits}
          </span>
          <span className="sr-only">{formatUnits(totalUnits)}</span>
          <span className="text-xs text-ink-helper block">وحدة دم</span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-200 text-secondary-700 flex items-center justify-center shrink-0">
          <Droplet className="w-5 h-5" />
        </div>
      </div>

      <div className="p-4 rounded-xl bg-app border border-border-subtle flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-xs font-medium text-ink-muted">
            فصائل بنقص حرج
          </span>
          <span
            className={`text-2xl font-bold block mt-0.5 ${
              !hasRecorded
                ? 'text-ink-muted'
                : hasCritical
                ? 'text-danger-700'
                : 'text-ink'
            }`}
          >
            {hasRecorded ? criticalCount : '—'}
          </span>
          <span className="text-xs text-ink-helper block">
            {formatRecordedBloodTypes(recordedCount)}
          </span>
        </div>
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
            hasCritical
              ? 'bg-danger-50 border-danger-200 text-danger-700'
              : 'bg-surface border-border-subtle text-ink-muted'
          }`}
        >
          <AlertOctagon className="w-5 h-5" />
        </div>
      </div>

      <div className="p-4 rounded-xl bg-app border border-border-subtle flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-xs font-medium text-ink-muted">
            آخر تحديث
          </span>
          {latestUpdatedAt ? (
            <span
              className="text-sm font-bold text-ink block mt-1.5 break-words"
              title={formatDateTime(latestUpdatedAt)}
            >
              {formatRelativeTime(latestUpdatedAt)}
            </span>
          ) : (
            <span className="text-sm font-semibold text-ink-muted block mt-1.5">
              لم يُسجَّل رصيد بعد
            </span>
          )}
        </div>
        <div className="w-10 h-10 rounded-xl bg-surface border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};

export const StockSkeleton: FC = () => (
  <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="جاري تحميل المخزون">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-20 rounded-xl bg-surface-muted border border-border-subtle" />
      ))}
    </div>
    <div className="space-y-2.5">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-surface-muted border border-border-subtle" />
      ))}
    </div>
  </div>
);

export const StockFooterNotes: FC<{ thresholds: StockThresholds }> = ({ thresholds }) => (
  <div className="pt-3 border-t border-border-divider flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-helper">
    <p>الأرصدة تقديرية يحدّثها طاقم المؤسسة.</p>
    <p>
      عتبات افتراضية للمنصة قابلة للمراجعة (الحرج: {thresholds.critical} فأقل، المنخفض: {thresholds.low} فأقل)
    </p>
  </div>
);

export interface StockReadOnlyTableProps {
  stock: StockItem[];
  thresholds: StockThresholds;
  staleDays: number;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showSummary?: boolean;
  noticeText?: string;
}

export const StockReadOnlyTable: FC<StockReadOnlyTableProps> = ({
  stock,
  thresholds,
  staleDays,
  isLoading = false,
  error = null,
  onRetry,
  showSummary = true,
  noticeText,
}) => {
  const orderedStock = sortStockItems(stock);
  const summary = computeStockSummary(orderedStock, thresholds, staleDays);

  if (isLoading) {
    return <StockSkeleton />;
  }

  if (error) {
    return (
      <Alert variant="danger" title="تعذر تحميل بيانات المخزون">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
          <p className="text-xs break-words [overflow-wrap:anywhere]">{error}</p>
          {onRetry && (
            <Button
              size="md"
              variant="outline"
              onClick={onRetry}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              إعادة المحاولة
            </Button>
          )}
        </div>
      </Alert>
    );
  }

  if (orderedStock.length === 0) {
    return (
      <Card className="p-8 text-center bg-app border-dashed border-border-subtle">
        <div className="w-11 h-11 rounded-2xl bg-surface border border-border-subtle text-ink-muted flex items-center justify-center mx-auto mb-2.5">
          <Inbox className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-ink">لا توجد بيانات مخزون متاحة حاليًا.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {noticeText && (
        <p className="text-xs sm:text-sm font-medium text-ink-muted bg-app border border-border-subtle rounded-xl px-4 py-3">
          {noticeText}
        </p>
      )}

      {summary.recordedCount === 0 ? (
        <Alert variant="info">
          لم تُسجَّل أرصدة لهذه المؤسسة بعد.
        </Alert>
      ) : summary.isStale ? (
        <Alert variant="warning">
          لم يُحدَّث هذا الرصيد منذ فترة، وقد لا يعكس الوضع الحالي.
        </Alert>
      ) : null}

      {showSummary && (
        <StockSummaryCards
          totalUnits={summary.totalUnits}
          recordedCount={summary.recordedCount}
          criticalCount={summary.criticalCount}
          latestUpdatedAt={summary.latestUpdatedAt}
        />
      )}

      {/* Desktop Table */}
      <div className="hidden md:block border border-border-subtle rounded-2xl overflow-hidden">
        <table className="w-full text-start text-sm border-collapse">
          <thead className="bg-app border-b border-border-subtle text-xs font-semibold text-ink-muted">
            <tr>
              <th className="py-3.5 px-4 text-start">الفصيلة</th>
              <th className="py-3.5 px-4 text-start">الرصيد (وحدات)</th>
              <th className="py-3.5 px-4 text-start">الحالة</th>
              <th className="py-3.5 px-4 text-start">آخر تحديث</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-divider bg-surface">
            {orderedStock.map((item) => {
              const recorded = isRecorded(item);
              const statusLevel = getStockStatus(item, thresholds);
              return (
                <tr key={item.bloodType} className="hover:bg-app/60 transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <BloodTypeLabel value={item.bloodType} showBadge variant="soft" size="md" />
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
                        <span className="sr-only">{formatUnits(item.unitsAvailable)}</span>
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
          return (
            <div
              key={item.bloodType}
              className="p-4 rounded-xl bg-surface border border-border-subtle space-y-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <BloodTypeLabel value={item.bloodType} showBadge variant="soft" size="md" />
                <StockStatusBadge level={statusLevel} />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-ink-muted font-medium">الرصيد (وحدات):</span>
                {recorded ? (
                  <>
                    <span className="text-2xl font-bold text-ink" aria-hidden="true">
                      {item.unitsAvailable}
                    </span>
                    <span className="sr-only">{formatUnits(item.unitsAvailable)}</span>
                  </>
                ) : (
                  <>
                    <span className="text-2xl font-bold text-ink-muted" aria-hidden="true">
                      —
                    </span>
                    <span className="sr-only">غير مسجّل</span>
                  </>
                )}
              </div>

              <div className="pt-2 border-t border-border-divider flex items-center justify-between text-xs text-ink-helper">
                <span>آخر تحديث:</span>
                {recorded && item.updatedAt ? (
                  <span title={formatDateTime(item.updatedAt)}>
                    {formatRelativeTime(item.updatedAt)}
                  </span>
                ) : (
                  <span>—</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <StockFooterNotes thresholds={thresholds} />
    </div>
  );
};
