import { useEffect, useState, type FC } from 'react';
import { BarChart3, Building2, Droplet, Hospital, TrendingUp } from 'lucide-react';
import type { BloodType } from '../../types/auth';
import { apiFetch } from '../../lib/api';
import { buildSmoothAreaPath, buildSmoothLinePath } from '../../lib/chartPaths';
import { BloodTypeLabel, Card } from '../ui';

interface AnalyticsDayPoint {
  date: string;
  orgsRegistered: number;
  requestsCreated: number;
  requestsFulfilled: number;
}

interface AdminAnalyticsResponse {
  days: number;
  series: AnalyticsDayPoint[];
  totals: {
    orgsRegistered: number;
    requestsCreated: number;
    requestsFulfilled: number;
  };
  orgTypes: {
    HOSPITAL: number;
    CTS: number;
  };
  bloodTypes: Array<{
    bloodType: BloodType;
    count: number;
  }>;
}

type RangeOption = 7 | 14 | 30;

const RANGE_OPTIONS: readonly { days: RangeOption; label: string }[] = [
  { days: 7, label: '7 أيام' },
  { days: 14, label: '14 يوماً' },
  { days: 30, label: '30 يوماً' },
] as const;

function formatShortDate(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}

export const AdminAnalyticsSection: FC = () => {
  const [days, setDays] = useState<RangeOption>(14);
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    apiFetch<AdminAnalyticsResponse>(`/admin/analytics?days=${days}`)
      .then((res) => {
        if (active) {
          setData(res);
          setHoveredIdx(null);
        }
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [days]);

  const series = data?.series ?? [];
  const maxVal = Math.max(
    4,
    ...series.map((p) => Math.max(p.orgsRegistered, p.requestsCreated))
  );

  const chartWidth = 640;
  const chartHeight = 190;
  const padX = 20;
  const padTop = 16;
  const padBottom = 26;
  const innerWidth = chartWidth - padX * 2;
  const innerHeight = chartHeight - padTop - padBottom;

  const getX = (index: number) => {
    if (series.length <= 1) return padX + innerWidth / 2;
    return padX + (index / (series.length - 1)) * innerWidth;
  };

  const getY = (val: number) => {
    return padTop + innerHeight - (val / maxVal) * innerHeight;
  };

  const buildPoints = (key: 'requestsCreated' | 'orgsRegistered') =>
    series.map((p, idx) => ({ x: getX(idx), y: getY(p[key]) }));

  const buildLinePath = (key: 'requestsCreated' | 'orgsRegistered') =>
    buildSmoothLinePath(buildPoints(key));

  const buildAreaPath = (key: 'requestsCreated' | 'orgsRegistered') =>
    buildSmoothAreaPath(buildPoints(key), padTop + innerHeight);

  const totalOrgsActive = (data?.orgTypes.HOSPITAL ?? 0) + (data?.orgTypes.CTS ?? 0);
  const hospitalPct =
    totalOrgsActive > 0
      ? Math.round(((data?.orgTypes.HOSPITAL ?? 0) / totalOrgsActive) * 100)
      : 0;
  const ctsPct = totalOrgsActive > 0 ? 100 - hospitalPct : 0;

  const topBloodTypes = (data?.bloodTypes ?? []).slice(0, 5);
  const maxBloodCount = Math.max(1, ...topBloodTypes.map((b) => b.count));

  const hoveredPoint = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* 1. Daily Trend Line/Area Chart */}
      <Card className="xl:col-span-7 p-5 sm:p-6 bg-surface border-border-subtle shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary-700 shrink-0" />
              <span>مؤشر النشاط اليومي</span>
            </h3>
            <p className="text-xs text-ink-muted">
              تطور تسجيل المؤسسات الصحية وطلبات الدم خلال آخر {days} يوماً
            </p>
          </div>

          <div className="inline-flex items-center gap-1 bg-app p-1 rounded-xl border border-border-subtle self-start sm:self-auto">
            {RANGE_OPTIONS.map((opt) => {
              const active = days === opt.days;
              return (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setDays(opt.days)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-surface text-ink shadow-sm border border-border-subtle'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mini KPI strip */}
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle">
            <span className="text-ink-helper block">مؤسسات مسجلة</span>
            <span className="text-base font-extrabold text-secondary-700">
              {data?.totals.orgsRegistered ?? 0}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle">
            <span className="text-ink-helper block">طلبات دم منشورة</span>
            <span className="text-base font-extrabold text-primary-700">
              {data?.totals.requestsCreated ?? 0}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle">
            <span className="text-ink-helper block">طلبات مكتملة</span>
            <span className="text-base font-extrabold text-emerald-700">
              {data?.totals.requestsFulfilled ?? 0}
            </span>
          </div>
        </div>

        {/* SVG Chart */}
        {isLoading ? (
          <div className="h-[190px] rounded-2xl bg-app animate-pulse" />
        ) : (
          <div className="relative">
            <div className="mb-2 min-h-[34px] px-3 py-1.5 rounded-xl bg-app border border-border-subtle text-xs flex flex-wrap items-center justify-between gap-2">
              {hoveredPoint ? (
                <>
                  <span className="font-bold text-ink">
                    التاريخ: <bdi dir="ltr">{hoveredPoint.date}</bdi>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-primary-700 font-semibold">
                      طلبات الدم: {hoveredPoint.requestsCreated}
                    </span>
                    <span className="text-secondary-700 font-semibold">
                      مؤسسات جديدة: {hoveredPoint.orgsRegistered}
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
              className="w-full h-[190px] overflow-visible select-none"
              role="img"
              aria-label="منحنى تسجيل المؤسسات وطلبات الدم"
            >
              <defs>
                <linearGradient id="adminReqAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#881337" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#881337" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="adminOrgAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f766e" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0f766e" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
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

              {/* Area fills */}
              <path d={buildAreaPath('requestsCreated')} fill="url(#adminReqAreaGrad)" />
              <path d={buildAreaPath('orgsRegistered')} fill="url(#adminOrgAreaGrad)" />

              {/* Lines */}
              <path
                d={buildLinePath('requestsCreated')}
                fill="none"
                stroke="#881337"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={buildLinePath('orgsRegistered')}
                fill="none"
                stroke="#0f766e"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Hover targets & dots */}
              {series.map((point, idx) => {
                const x = getX(idx);
                const yReq = getY(point.requestsCreated);
                const yOrg = getY(point.orgsRegistered);
                const isHovered = hoveredIdx === idx;
                const showLabel =
                  idx === 0 ||
                  idx === series.length - 1 ||
                  idx % Math.max(1, Math.floor(series.length / 5)) === 0;

                return (
                  <g
                    key={point.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    className="cursor-pointer"
                  >
                    {isHovered && (
                      <line
                        x1={x}
                        x2={x}
                        y1={padTop}
                        y2={padTop + innerHeight}
                        stroke="#94a3b8"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={yReq}
                      r={isHovered ? 4.5 : 2.5}
                      fill="#881337"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={yOrg}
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
                        y={chartHeight - 6}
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

            <div className="flex flex-wrap items-center justify-center gap-5 pt-2 text-xs text-ink-muted">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-primary-800 inline-block" />
                <span>طلبات الدم</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-secondary-700 inline-block" />
                <span>تسجيل المؤسسات</span>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 2. Org Type Split + Top Requested Blood Types */}
      <Card className="xl:col-span-5 p-5 sm:p-6 bg-surface border-border-subtle shadow-card flex flex-col justify-start gap-6">
        <div className="space-y-3">
          <h3 className="text-base font-bold text-ink flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-secondary-700 shrink-0" />
            <span>توزيع المنشآت والزمر المطلوبة</span>
          </h3>

          {/* Org Type Distribution */}
          <div className="p-3.5 rounded-2xl bg-app border border-border-subtle space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="flex items-center gap-1.5">
                <Hospital className="w-3.5 h-3.5 text-secondary-700" />
                المستشفيات ({data?.orgTypes.HOSPITAL ?? 0})
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary-700" />
                مراكز CTS ({data?.orgTypes.CTS ?? 0})
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden flex">
              <div
                className="bg-secondary-700 transition-all duration-500"
                style={{ width: `${hospitalPct}%` }}
              />
              <div
                className="bg-primary-700 transition-all duration-500"
                style={{ width: `${ctsPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-ink-helper">
              <span>{hospitalPct}% مستشفيات</span>
              <span>{ctsPct}% مراكز حقن الدم</span>
            </div>
          </div>
        </div>

        {/* Blood Types Breakdown */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink flex items-center gap-1.5">
              <Droplet className="w-3.5 h-3.5 text-primary-700" />
              أكثر الفصائل طلباً (آخر {days} يوماً)
            </span>
          </div>

          {topBloodTypes.length === 0 ? (
            <p className="text-xs text-ink-helper py-4 text-center rounded-xl bg-app border border-dashed border-border-subtle">
              لا توجد طلبات دم مسجلة في هذه الفترة.
            </p>
          ) : (
            <div className="space-y-2">
              {topBloodTypes.map((item) => {
                const widthPct = Math.max(8, Math.round((item.count / maxBloodCount) * 100));
                return (
                  <div key={item.bloodType} className="flex items-center gap-3 text-xs">
                    <div className="w-12 shrink-0">
                      <BloodTypeLabel value={item.bloodType} size="sm" />
                    </div>
                    <div className="flex-1 h-2 rounded-full bg-app overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary-700 transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="w-8 text-end font-bold text-ink tabular-nums">
                      {item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
