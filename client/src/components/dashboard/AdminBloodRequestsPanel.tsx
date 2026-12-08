import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import {
  Activity,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Inbox,
  RefreshCw,
  Users,
} from 'lucide-react';
import type {
  AdminBloodRequestItem,
  AdminBloodRequestsPagination,
  AdminBloodRequestsSummary,
  RequestStatus,
} from '../../types/bloodRequest';
import { fetchAdminBloodRequests } from '../../lib/bloodRequestApi';
import { getCompatibilityModeLabel } from '../../lib/bloodRequestLabels';
import { toArabicError } from '../../lib/errors';
import {
  formatDateTime,
  formatRelativeTime,
  formatUnits,
} from '../../lib/formatters';
import { ALGERIA_WILAYAS } from '../../lib/wilayas';
import { Alert, BloodTypeLabel, Button, Card } from '../ui';
import { RequestStatusBadge, UrgencyBadge } from '../bloodRequest/BloodRequestBadges';

const VISIBILITY_REFETCH_MIN_MS = 30_000;
const PAGE_SIZE = 10;

type AdminStatusFilter = 'NON_CANCELLED' | RequestStatus;
type AdminDaysFilter = '3' | '7' | '30' | 'ALL';

const DEFAULT_SUMMARY: AdminBloodRequestsSummary = {
  total: 0,
  open: 0,
  fulfilled: 0,
  closed: 0,
  cancelled: 0,
};

const DEFAULT_PAGINATION: AdminBloodRequestsPagination = {
  page: 1,
  limit: PAGE_SIZE,
  totalItems: 0,
  totalPages: 1,
};

const FILTER_TABS: readonly { id: AdminStatusFilter; label: string }[] = [
  { id: 'NON_CANCELLED', label: 'النشطة والمكتملة' },
  { id: 'OPEN', label: 'مفتوح' },
  { id: 'FULFILLED', label: 'مكتمل' },
  { id: 'CLOSED', label: 'مغلق' },
  { id: 'CANCELLED', label: 'ملغى' },
] as const;

const DAYS_OPTIONS: readonly { id: AdminDaysFilter; label: string }[] = [
  { id: '3', label: 'آخر 3 أيام' },
  { id: '7', label: 'آخر 7 أيام' },
  { id: '30', label: 'آخر 30 يوماً' },
  { id: 'ALL', label: 'كل الأوقات' },
] as const;

export const AdminBloodRequestsPanel: FC = () => {
  const [statusFilter, setStatusFilter] = useState<AdminStatusFilter>('NON_CANCELLED');
  const [daysFilter, setDaysFilter] = useState<AdminDaysFilter>('3');
  const [isDaysOpen, setIsDaysOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [requests, setRequests] = useState<AdminBloodRequestItem[]>([]);
  const [summary, setSummary] = useState<AdminBloodRequestsSummary>(DEFAULT_SUMMARY);
  const [pagination, setPagination] =
    useState<AdminBloodRequestsPagination>(DEFAULT_PAGINATION);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const lastFetchAtRef = useRef<number>(0);
  const daysDropdownRef = useRef<HTMLDivElement>(null);

  const loadRequests = useCallback(
    async (filter: AdminStatusFilter, days: AdminDaysFilter, currentPage: number) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchAdminBloodRequests({
          status: filter === 'NON_CANCELLED' ? undefined : filter,
          excludeCancelled: filter === 'NON_CANCELLED',
          days: days === 'ALL' ? undefined : Number(days),
          page: currentPage,
          limit: PAGE_SIZE,
        });
        setRequests(data.bloodRequests);
        setSummary(data.summary);
        setPagination(data.pagination);
        lastFetchAtRef.current = Date.now();
      } catch (err) {
        if ((err as { handled?: boolean })?.handled) {
          return;
        }
        setError(toArabicError(err, 'تعذر تحميل سجل طلبات الدم على المنصة.'));
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadRequests(statusFilter, daysFilter, page);
  }, [statusFilter, daysFilter, page, loadRequests]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchAtRef.current < VISIBILITY_REFETCH_MIN_MS) return;
      loadRequests(statusFilter, daysFilter, page);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [statusFilter, daysFilter, page, loadRequests]);

  const handleStatusChange = (nextStatus: AdminStatusFilter) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleDaysChange = (nextDays: AdminDaysFilter) => {
    setDaysFilter(nextDays);
    setPage(1);
    setIsDaysOpen(false);
  };

  useEffect(() => {
    if (!isDaysOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        daysDropdownRef.current &&
        !daysDropdownRef.current.contains(event.target as Node)
      ) {
        setIsDaysOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDaysOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDaysOpen]);

  const activeDaysLabel =
    DAYS_OPTIONS.find((opt) => opt.id === daysFilter)?.label ?? 'آخر 3 أيام';

  const getTabCount = (tabId: AdminStatusFilter): number => {
    switch (tabId) {
      case 'NON_CANCELLED':
        return summary.open + summary.fulfilled + summary.closed;
      case 'OPEN':
        return summary.open;
      case 'FULFILLED':
        return summary.fulfilled;
      case 'CLOSED':
        return summary.closed;
      case 'CANCELLED':
        return summary.cancelled;
    }
  };

  return (
    <Card className="p-5 sm:p-7 bg-surface border-border-subtle shadow-card space-y-6">
      <div className="flex flex-col gap-4 pb-5 border-b border-border-divider">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Activity className="w-5 h-5 text-primary-700 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              مراقبة طلبات الدم على المنصة
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-muted text-ink-muted border border-border-subtle">
              للقراءة فقط
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            عرض رقابي لحالة الطلبات الجارية والمكتملة وإحصاءات الاستجابات دون كشف أي بيانات شخصية للمتبرعين.
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="تصفية طلبات الدم"
            className="flex flex-wrap items-center gap-1.5 bg-app p-1.5 rounded-xl border border-border-subtle"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleStatusChange(tab.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-surface text-ink shadow-sm border border-border-subtle'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                      isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'bg-surface-muted text-ink-subtle'
                    }`}
                  >
                    {getTabCount(tab.id)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div ref={daysDropdownRef} className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isDaysOpen}
              aria-label="تصفية حسب النطاق الزمني"
              onClick={() => setIsDaysOpen((prev) => !prev)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/25 ${
                isDaysOpen
                  ? 'bg-surface border-primary-600 text-ink shadow-sm ring-2 ring-primary-500/15'
                  : 'bg-app border-border-subtle text-ink hover:bg-surface hover:border-slate-300'
              }`}
            >
              <Calendar className="w-4 h-4 text-primary-700 shrink-0" />
              <span>{activeDaysLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 ${
                  isDaysOpen ? 'rotate-180 text-primary-700' : ''
                }`}
              />
            </button>

            {isDaysOpen && (
              <div
                role="listbox"
                aria-label="النطاق الزمني"
                className="absolute end-0 mt-2 w-48 rounded-2xl bg-surface border border-border-subtle shadow-card p-1.5 z-30 animate-in fade-in duration-100"
              >
                {DAYS_OPTIONS.map((opt) => {
                  const isSelected = opt.id === daysFilter;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleDaysChange(opt.id)}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors text-start ${
                        isSelected
                          ? 'bg-primary-50 text-primary-700'
                          : 'text-ink hover:bg-app'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary-700 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadRequests(statusFilter, daysFilter, page)}
            disabled={isLoading}
            icon={
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              />
            }
            className="min-h-[42px]"
          >
            تحديث
          </Button>
          </div>
        </div>
      </div>

      {error ? (
        <Alert variant="danger" title="تعذر تحميل الطلبات">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => loadRequests(statusFilter, daysFilter, page)}
            >
              إعادة المحاولة
            </Button>
          </div>
        </Alert>
      ) : null}

      {isLoading ? (
        <div
          className="space-y-3 animate-pulse"
          aria-busy="true"
          aria-label="جاري تحميل طلبات الدم للمشرف العام"
        >
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 rounded-xl bg-surface-muted border border-border-subtle"
            />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-2xl bg-app/50 border border-dashed border-border-subtle space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-surface border border-border-subtle flex items-center justify-center text-ink-muted">
            <Inbox className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-ink">
            لا توجد طلبات دم مطابقة للتصفية الحالية
          </p>
          <p className="text-xs text-ink-muted">
            ستظهر هنا جميع طلبات الدم المسجلة من المؤسسات الصحية الموثقة فور إنشائها.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 lg:hidden">
            {requests.map((req) => {
              const wilayaName =
                ALGERIA_WILAYAS[req.organization.wilayaCode] || 'غير محددة';
              const orgTypeLabel =
                req.organization.type === 'CTS' ? 'مركز حقن الدم' : 'مستشفى';

              return (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-surface border border-border-subtle space-y-3"
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-bold text-ink break-words [overflow-wrap:anywhere]">
                        <bdi dir="auto">{req.organization.name}</bdi>
                      </p>
                      <p className="text-xs text-ink-muted">
                        {orgTypeLabel} • {req.organization.wilayaCode} - {wilayaName}
                      </p>
                    </div>
                    <RequestStatusBadge status={req.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <BloodTypeLabel
                      value={req.bloodType}
                      showBadge
                      variant="soft"
                      size="sm"
                    />
                    <UrgencyBadge urgency={req.urgency} />
                    {req.status === 'OPEN' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-surface-muted text-ink-muted border border-border-subtle">
                        الجولة {req.currentRound} من 4
                      </span>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-app/60 rounded-lg p-2.5 border border-border-subtle">
                    <div>
                      <span className="text-ink-muted">الوحدات: </span>
                      <span className="font-bold text-ink">
                        {req.unitsConfirmed} / {req.unitsNeeded}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted">التوافق: </span>
                      <span className="font-semibold text-ink">
                        {getCompatibilityModeLabel(req.compatibilityMode)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-ink-muted">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        متبرعون: {req.counts.donorsAlerted} منبّه / {req.counts.donorsAccepted} موافق / {req.counts.donorsConfirmed} مؤكد
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-ink-muted">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        مؤسسات: {req.counts.orgsAlerted} منبّهة / {req.counts.orgsOffered} عرض / {req.counts.orgsReserved} محجوز / {req.counts.orgsConfirmed} مؤكد
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span title={formatDateTime(req.createdAt)}>
                      أُنشئ {formatRelativeTime(req.createdAt)}
                    </span>
                  </div>

                  {req.status === 'CANCELLED' && req.cancellationReason ? (
                    <div className="text-xs text-danger-700 bg-danger-50 border border-danger-200 rounded-lg p-2 break-words [overflow-wrap:anywhere]">
                      سبب الإلغاء: {req.cancellationReason}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-app/70 border-b border-border-subtle text-xs font-bold text-ink-muted">
                  <th className="py-3 px-4 text-start">المؤسسة الطالبة</th>
                  <th className="py-3 px-4 text-start">الفصيلة والتوافق</th>
                  <th className="py-3 px-4 text-start">الوحدات</th>
                  <th className="py-3 px-4 text-start">الاستعجال والحالة</th>
                  <th className="py-3 px-4 text-start">استجابات المتبرعين</th>
                  <th className="py-3 px-4 text-start">عروض المؤسسات</th>
                  <th className="py-3 px-4 text-start">الإنشاء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider text-sm">
                {requests.map((req) => {
                  const wilayaName =
                    ALGERIA_WILAYAS[req.organization.wilayaCode] || 'غير محددة';
                  const orgTypeLabel =
                    req.organization.type === 'CTS' ? 'مركز حقن الدم' : 'مستشفى';

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-app/40 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 max-w-[230px]">
                        <p className="font-bold text-ink break-words [overflow-wrap:anywhere]">
                          <bdi dir="auto">{req.organization.name}</bdi>
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {orgTypeLabel} • {req.organization.wilayaCode} - {wilayaName}
                        </p>
                        {req.status === 'CANCELLED' && req.cancellationReason ? (
                          <p className="text-xs text-danger-700 mt-1 break-words [overflow-wrap:anywhere]">
                            سبب الإلغاء: {req.cancellationReason}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <BloodTypeLabel
                            value={req.bloodType}
                            showBadge
                            variant="soft"
                            size="sm"
                          />
                          <p className="text-xs text-ink-muted">
                            {getCompatibilityModeLabel(req.compatibilityMode)}
                          </p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-bold text-ink">
                          <Droplet className="w-4 h-4 text-primary-700 shrink-0" />
                          <span>
                            {req.unitsConfirmed} / {formatUnits(req.unitsNeeded)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <UrgencyBadge urgency={req.urgency} />
                          <RequestStatusBadge status={req.status} />
                          {req.status === 'OPEN' ? (
                            <span className="text-[11px] font-medium text-ink-muted">
                              الجولة {req.currentRound} / 4
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-muted whitespace-nowrap">
                        <div className="space-y-0.5">
                          <p>منبّهون: {req.counts.donorsAlerted}</p>
                          <p className="text-ink font-semibold">
                            موافقون: {req.counts.donorsAccepted}
                          </p>
                          <p className="text-success-700 font-semibold">
                            مؤكدو التبرع: {req.counts.donorsConfirmed}
                          </p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-muted whitespace-nowrap">
                        <div className="space-y-0.5">
                          <p>منبّهة: {req.counts.orgsAlerted}</p>
                          <p>معروضة: {req.counts.orgsOffered}</p>
                          <p className="text-warning-800 font-semibold">
                            محجوزة: {req.counts.orgsReserved}
                          </p>
                          <p className="text-success-700 font-semibold">
                            مؤكدة: {req.counts.orgsConfirmed}
                          </p>
                        </div>
                      </td>
                      <td
                        className="py-3.5 px-4 text-xs text-ink-muted whitespace-nowrap"
                        title={formatDateTime(req.createdAt)}
                      >
                        {formatRelativeTime(req.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border-divider text-xs text-ink-muted">
            <span>
              صفحة <strong className="text-ink">{pagination.page}</strong> من{' '}
              <strong className="text-ink">{pagination.totalPages}</strong> (إجمالي{' '}
              <strong className="text-ink">{pagination.totalItems}</strong> طلب)
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                icon={<ChevronRight className="w-4 h-4" />}
              >
                السابق
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                icon={<ChevronLeft className="w-4 h-4" />}
              >
                التالي
              </Button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
