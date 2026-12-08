import { useEffect, useState, type FC } from 'react';
import { BarChart3, Boxes, Droplet, TrendingUp } from 'lucide-react';
import type { StockItem, StockThresholds } from '../../types/stock';
import type { BloodRequestItem } from '../../types/bloodRequest';
import { fetchStock } from '../../lib/stockApi';
import { fetchBloodRequests } from '../../lib/bloodRequestApi';
import { buildSmoothAreaPath, buildSmoothLinePath } from '../../lib/chartPaths';
import { BloodTypeLabel, Card } from '../ui';

interface OrgAnalyticsSectionProps {
  organizationId: string;
  onNavigateStock?: () => void;
  onNavigateRequests?: () => void;
}

const BLOOD_TYPE_ORDER = [
  'O_POS',
  'O_NEG',
  'A_POS',
  'A_NEG',
  'B_POS',
  'B_NEG',
  'AB_POS',
  'AB_NEG',
] as const;

interface DayActivityPoint {
  date: string;
  requestsCount: number;
  unitsNeeded: number;
  unitsConfirmed: number;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatShortDate(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}

export const OrgAnalyticsSection: FC<OrgAnalyticsSectionProps> = ({
  organizationId,
  onNavigateStock,
  onNavigateRequests,
}) => {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [thresholds, setThresholds] = useState<StockThresholds>({ critical: 2, low: 5 });
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);

    Promise.all([
      fetchStock(organizationId),
      fetchBloodRequests({ days: 14, page: 1, limit: 50 }),
    ])
      .then(([stockRes, reqRes]) => {
        if (!active) return;
        setStock(stockRes.stock || []);
        setThresholds(stockRes.thresholds || { critical: 2, low: 5 });
        setRequests(reqRes.bloodRequests || []);
      })
      .catch(() => {
        // Keep empty fallback silently on overview widget
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  const stockMap = new Map(stock.map((s) => [s.bloodType, s.unitsAvailable]));
  const orderedStock = BLOOD_TYPE_ORDER.map((bt) => ({
    bloodType: bt,
    units: stockMap.get(bt) ?? 0,
  }));
  const maxStockUnits = Math.max(10, ...orderedStock.map((s) => s.units));

  const getStockBarStyle = (units: number) => {
    if (units <= thresholds.critical) {
      return {
        bar: 'bg-danger-600',
        text: 'text-danger-700',
        label: 'حرج',
      };
    }
    if (units <= thresholds.low) {
      return {
        bar: 'bg-amber-500',
        text: 'text-amber-800',
        label: 'منخفض',
      };
    }
    return {
      bar: 'bg-secondary-700',
      text: 'text-secondary-700',
      label: 'آمن',
    };
  };

  // Build 14-day activity series
  const days = 14;
  const now = new Date();
  const startDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1))
  );
  const seriesMap = new Map<string, DayActivityPoint>();
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
    const key = toUtcDateKey(d);
    seriesMap.set(key, {
      date: key,
      requestsCount: 0,
      unitsNeeded: 0,
      unitsConfirmed: 0,
    });
  }

  for (const req of requests) {
    const key = toUtcDateKey(new Date(req.createdAt));
    const point = seriesMap.get(key);
    if (point) {
      point.requestsCount += 1;
      point.unitsNeeded += req.unitsNeeded;
      point.unitsConfirmed += req.unitsConfirmed;
    }
  }

  const series = Array.from(seriesMap.values());
  const maxUnits = Math.max(
    4,
    ...series.map((p) => Math.max(p.unitsNeeded, p.unitsConfirmed))
  );

  const openCount = requests.filter((r) => r.status === 'OPEN').length;
  const doneCount = requests.filter(
    (r) => r.status === 'FULFILLED' || r.status === 'CLOSED'
  ).length;
  const totalConfirmedUnits = requests.reduce((sum, r) => sum + r.unitsConfirmed, 0);

  const chartWidth = 560;
  const chartHeight = 165;
  const padX = 18;
  const padTop = 14;
  const padBottom = 24;
  const innerWidth = chartWidth - padX * 2;
  const innerHeight = chartHeight - padTop - padBottom;

  const getX = (index: number) =>
    series.length <= 1 ? padX + innerWidth / 2 : padX + (index / (series.length - 1)) * innerWidth;
  const getY = (val: number) => padTop + innerHeight - (val / maxUnits) * innerHeight;

  const buildPoints = (key: 'unitsNeeded' | 'unitsConfirmed') =>
    series.map((p, idx) => ({ x: getX(idx), y: getY(p[key]) }));

  const buildLinePath = (key: 'unitsNeeded' | 'unitsConfirmed') =>
    buildSmoothLinePath(buildPoints(key));

  const buildAreaPath = (key: 'unitsNeeded' | 'unitsConfirmed') =>
    buildSmoothAreaPath(buildPoints(key), padTop + innerHeight);

  const hoveredPoint = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* 1. 8 Blood Types Stock Bar Chart */}
      <Card className="xl:col-span-6 p-5 sm:p-6 bg-surface border-border-subtle shadow-card rounded-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary-700 shrink-0" />
              <span>مخطط مخزون الفصائل الثماني</span>
            </h3>
            <p className="text-xs text-ink-muted">
              توزيع الوحدات المتوفرة حسب مستوى الأمان (حرج ≤ {thresholds.critical} · منخفض ≤ {thresholds.low})
            </p>
          </div>
          {onNavigateStock && (
            <button
              type="button"
              onClick={onNavigateStock}
              className="text-xs font-bold text-primary-700 hover:underline shrink-0 flex items-center gap-1"
            >
              <Boxes className="w-3.5 h-3.5" />
              إدارة المخزون
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="h-48 rounded-2xl bg-app animate-pulse" />
        ) : (
          <div className="space-y-3">
            <div className="h-44 px-2 pt-6 pb-2 rounded-2xl bg-app border border-border-subtle grid grid-cols-8 gap-2 items-end">
              {orderedStock.map((item) => {
                const style = getStockBarStyle(item.units);
                const heightPct =
                  item.units === 0 ? 4 : Math.max(10, Math.round((item.units / maxStockUnits) * 100));
                return (
                  <div
                    key={item.bloodType}
                    className="h-full flex flex-col items-center justify-end gap-1.5"
                    title={`${item.bloodType}: ${item.units} وحدة (${style.label})`}
                  >
                    <span className={`text-[11px] font-extrabold tabular-nums ${style.text}`}>
                      {item.units}
                    </span>
                    <div className="w-full max-w-[28px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${style.bar}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-8 gap-2 px-2">
              {orderedStock.map((item) => (
                <div key={item.bloodType} className="flex justify-center">
                  <BloodTypeLabel value={item.bloodType} size="sm" />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary-700 inline-block" />
                آمن
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                منخفض
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-danger-600 inline-block" />
                حرج
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* 2. Organization 14-Day Blood Request Activity Chart */}
      <Card className="xl:col-span-6 p-5 sm:p-6 bg-surface border-border-subtle shadow-card rounded-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-secondary-700 shrink-0" />
              <span>نشاط طلبات المؤسسة (آخر 14 يوماً)</span>
            </h3>
            <p className="text-xs text-ink-muted">
              مقارنة الوحدات المطلوبة بالوحدات المؤكدة والمستلمة
            </p>
          </div>
          {onNavigateRequests && (
            <button
              type="button"
              onClick={onNavigateRequests}
              className="text-xs font-bold text-secondary-700 hover:underline shrink-0 flex items-center gap-1"
            >
              <Droplet className="w-3.5 h-3.5" />
              عرض الطلبات
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle">
            <span className="text-ink-helper block">طلبات مفتوحة</span>
            <span className="text-base font-extrabold text-primary-700">{openCount}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle">
            <span className="text-ink-helper block">طلبات مكتملة</span>
            <span className="text-base font-extrabold text-emerald-700">{doneCount}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle">
            <span className="text-ink-helper block">وحدات مستلمة</span>
            <span className="text-base font-extrabold text-secondary-700">
              {totalConfirmedUnits}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="h-[165px] rounded-2xl bg-app animate-pulse" />
        ) : (
          <div>
            <div className="mb-2 min-h-[34px] px-3 py-1.5 rounded-xl bg-app border border-border-subtle text-xs flex flex-wrap items-center justify-between gap-2">
              {hoveredPoint ? (
                <>
                  <span className="font-bold text-ink">
                    <bdi dir="ltr">{hoveredPoint.date}</bdi> ({hoveredPoint.requestsCount} طلب)
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-primary-700 font-semibold">
                      مطلوبة: {hoveredPoint.unitsNeeded}
                    </span>
                    <span className="text-secondary-700 font-semibold">
                      مؤكدة: {hoveredPoint.unitsConfirmed}
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-ink-helper">
                  مرّر المؤشر على المنحنى لعرض تفاصيل كل يوم
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              onMouseLeave={() => setHoveredIdx(null)}
              className="w-full h-[165px] overflow-visible select-none"
              role="img"
              aria-label="منحنى نشاط طلبات المؤسسة"
            >
              <defs>
                <linearGradient id="orgNeededAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#881337" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#881337" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="orgConfirmedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f766e" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0f766e" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((ratio) => {
                const y = padTop + innerHeight * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    x2={chartWidth - padX}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                );
              })}

              <path d={buildAreaPath('unitsNeeded')} fill="url(#orgNeededAreaGrad)" />
              <path d={buildAreaPath('unitsConfirmed')} fill="url(#orgConfirmedAreaGrad)" />

              <path
                d={buildLinePath('unitsNeeded')}
                fill="none"
                stroke="#881337"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={buildLinePath('unitsConfirmed')}
                fill="none"
                stroke="#0f766e"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {series.map((point, idx) => {
                const x = getX(idx);
                const isHovered = hoveredIdx === idx;
                const showLabel =
                  idx === 0 || idx === series.length - 1 || idx % 4 === 0;
                return (
                  <g
                    key={point.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={x}
                      cy={getY(point.unitsNeeded)}
                      r={isHovered ? 4.5 : 2.5}
                      fill="#881337"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={getY(point.unitsConfirmed)}
                      r={isHovered ? 4.5 : 2.5}
                      fill="#0f766e"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <rect
                      x={x - innerWidth / Math.max(2, series.length * 2)}
                      y={padTop}
                      width={innerWidth / Math.max(1, series.length)}
                      height={innerHeight}
                      fill="transparent"
                    />
                    {showLabel && (
                      <text
                        x={x}
                        y={chartHeight - 5}
                        textAnchor="middle"
                        className="fill-slate-400 text-[10px]"
                      >
                        {formatShortDate(point.date)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap items-center justify-center gap-5 pt-1 text-[11px] text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-primary-800 inline-block" />
                وحدات مطلوبة
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-secondary-700 inline-block" />
                وحدات مؤكدة
              </span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
