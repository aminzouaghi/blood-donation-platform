import { Fragment, useCallback, useEffect, useRef, useState, type FC } from 'react';
import {
  BellRing,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  Clock,
  Info,
  CircleDot,
  XCircle,
  Archive,
  Inbox,
  Users,
  ChevronDown,
  ChevronUp,
  Send,
} from 'lucide-react';
import type {
  BloodRequestItem,
  CreateBloodRequestPayload,
  RequestStatus,
  UrgencyLevel,
} from '../../types/bloodRequest';
import {
  cancelBloodRequest,
  closeBloodRequest,
  createBloodRequest,
  fetchBloodRequests,
  retryRequestAlerts,
} from '../../lib/bloodRequestApi';
import {
  getCompatibilityModeLabel,
  getRequestStatusLabel,
  getUrgencyLabel,
} from '../../lib/bloodRequestLabels';
import { toArabicError } from '../../lib/errors';
import {
  formatDateTime,
  formatRelativeTime,
  formatUnits,
} from '../../lib/formatters';
import { Alert, BloodTypeLabel, Button, Card, CardContent } from '../ui';
import { BloodRequestCreateDialog } from './BloodRequestCreateDialog';
import { BloodRequestCancelDialog } from './BloodRequestCancelDialog';
import { RequestDonorResponsesSection } from './RequestDonorResponsesSection';
import { RequestOrgResponsesSection } from './RequestOrgResponsesSection';
import {
  BLOOD_REQUEST_PANEL_NOTICE,
  SUSPENDED_RESPONSES_NOTICE,
  formatBloodRequestCreationFeedback,
  formatRetryAlertsFeedback,
} from './bloodRequestHelpers';

const VISIBILITY_REFETCH_MIN_MS = 30_000;

export interface BloodRequestPanelProps {
  canCreate: boolean;
  isSuspended?: boolean;
}

type StatusFilter = 'ALL' | 'OPEN' | 'CANCELLED';

const UrgencyBadge: FC<{ urgency: UrgencyLevel }> = ({ urgency }) => {
  const config: Record<
    UrgencyLevel,
    { className: string; icon: JSX.Element }
  > = {
    CRITICAL: {
      className: 'bg-danger-50 text-danger-700 border-danger-200',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-danger-700 shrink-0" />,
    },
    HIGH: {
      className: 'bg-primary-50 text-primary-700 border-primary-200',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-primary-700 shrink-0" />,
    },
    MEDIUM: {
      className: 'bg-warning-50 text-warning-800 border-warning-200',
      icon: <Clock className="w-3.5 h-3.5 text-warning-800 shrink-0" />,
    },
    LOW: {
      className: 'bg-info-50 text-info-700 border-info-200',
      icon: <Info className="w-3.5 h-3.5 text-info-700 shrink-0" />,
    },
  };

  const current = config[urgency];
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap select-none ${current.className}`}
    >
      {current.icon}
      <span>{getUrgencyLabel(urgency)}</span>
    </span>
  );
};

const RequestStatusBadge: FC<{ status: RequestStatus }> = ({ status }) => {
  const config: Record<
    RequestStatus,
    { className: string; icon: JSX.Element }
  > = {
    OPEN: {
      className: 'bg-secondary-50 text-secondary-700 border-secondary-200',
      icon: <CircleDot className="w-3.5 h-3.5 text-secondary-700 shrink-0" />,
    },
    CANCELLED: {
      className: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <XCircle className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
    },
    FULFILLED: {
      className: 'bg-success-50 text-success-700 border-success-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-success-700 shrink-0" />,
    },
    CLOSED: {
      className: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <Archive className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
    },
  };

  const current = config[status];
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap select-none ${current.className}`}
    >
      {current.icon}
      <span>{getRequestStatusLabel(status)}</span>
    </span>
  );
};

const BloodRequestsSkeleton: FC = () => (
  <div
    className="space-y-3 animate-pulse"
    aria-busy="true"
    aria-label="جاري تحميل طلبات الدم"
  >
    {[1, 2, 3].map((i) => (
      <div
        key={i}
        className="h-16 rounded-xl bg-surface-muted border border-border-subtle"
      />
    ))}
  </div>
);

function sortNewestFirst(items: BloodRequestItem[]): BloodRequestItem[] {
  return [...items].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export const BloodRequestPanel: FC<BloodRequestPanelProps> = ({
  canCreate,
  isSuspended = false,
}) => {
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [warningFeedback, setWarningFeedback] = useState<{
    requestId: string;
    message: string;
    showRetry: boolean;
  } | null>(null);
  const [isRetryingCreateAlerts, setIsRetryingCreateAlerts] = useState<boolean>(false);
  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);
  const [orgRefreshSignal, setOrgRefreshSignal] = useState<number>(0);

  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [cancellingItem, setCancellingItem] = useState<BloodRequestItem | null>(
    null
  );
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [closingRequestId, setClosingRequestId] = useState<string | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);

  const lastFetchedAtRef = useRef<number>(0);
  const statusTimerRef = useRef<number | null>(null);

  const loadRequests = useCallback(
    async (
      mode: 'initial' | 'refresh' = 'initial',
      filter: StatusFilter = statusFilter
    ) => {
      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const res = await fetchBloodRequests(
          filter === 'ALL' ? undefined : filter
        );
        setRequests(sortNewestFirst(res.bloodRequests || []));
        lastFetchedAtRef.current = Date.now();
      } catch (err: any) {
        if (err?.handled) return;
        setLoadError(
          toArabicError(err, 'تعذر تحميل طلبات الدم، يرجى المحاولة مجددًا.')
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    loadRequests('initial', statusFilter);
  }, [loadRequests, statusFilter]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchedAtRef.current < VISIBILITY_REFETCH_MIN_MS) {
        return;
      }
      loadRequests('refresh', statusFilter);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadRequests, statusFilter]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const showStatusMessage = (msg: string) => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setStatusMessage(msg);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 6000);
  };

  const handleCreateSubmit = async (payload: CreateBloodRequestPayload) => {
    if (isCreating || !canCreate) return;
    setCreateError(null);
    setIsCreating(true);

    try {
      const res = await createBloodRequest(payload);
      if (statusFilter === 'ALL' || statusFilter === 'OPEN') {
        setRequests((prev) =>
          sortNewestFirst([
            res.bloodRequest,
            ...prev.filter((item) => item.id !== res.bloodRequest.id),
          ])
        );
      } else {
        setStatusFilter('ALL');
      }
      setIsCreateOpen(false);

      const feedback = formatBloodRequestCreationFeedback(res.alerts);
      if (feedback.variant === 'success') {
        setWarningFeedback(null);
        showStatusMessage(feedback.message);
      } else {
        setStatusMessage(null);
        setWarningFeedback({
          requestId: res.bloodRequest.id,
          message: feedback.message,
          showRetry: feedback.showRetry,
        });
      }
    } catch (err: any) {
      if (err?.handled) return;
      setCreateError(
        toArabicError(err, 'تعذر تسجيل طلب الدم، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleRetryWarningAlerts = async () => {
    if (!warningFeedback || isRetryingCreateAlerts) return;
    setIsRetryingCreateAlerts(true);

    try {
      const res = await retryRequestAlerts(warningFeedback.requestId);
      const feedback = formatRetryAlertsFeedback(res.alerts);
      if (feedback.variant === 'success') {
        setWarningFeedback(null);
        showStatusMessage(feedback.message);
      } else {
        setWarningFeedback({
          requestId: warningFeedback.requestId,
          message: feedback.message,
          showRetry: res.alerts.status === 'FAILED',
        });
      }
    } catch (err: any) {
      if (err?.handled) return;
      setWarningFeedback({
        requestId: warningFeedback.requestId,
        message: toArabicError(
          err,
          'تعذر إعادة محاولة إرسال التنبيهات، يرجى المحاولة مجددًا.'
        ),
        showRetry: true,
      });
    } finally {
      setIsRetryingCreateAlerts(false);
    }
  };

  const handleCancelConfirm = async (requestId: string, reason: string) => {
    if (isCancelling) return;
    setCancelError(null);
    setIsCancelling(true);

    try {
      const res = await cancelBloodRequest(requestId, { reason });
      setRequests((prev) => {
        if (statusFilter === 'OPEN') {
          return prev.filter((item) => item.id !== res.bloodRequest.id);
        }
        return sortNewestFirst(
          prev.map((item) =>
            item.id === res.bloodRequest.id ? res.bloodRequest : item
          )
        );
      });
      if (expandedRequestId === res.bloodRequest.id) {
        setExpandedRequestId(null);
      }
      if (warningFeedback?.requestId === res.bloodRequest.id) {
        setWarningFeedback(null);
      }
      setCancellingItem(null);
      showStatusMessage('تم تسجيل إلغاء طلب الدم في سجل المؤسسة.');
    } catch (err: any) {
      if (err?.handled) return;
      setCancelError(
        toArabicError(err, 'تعذر إلغاء طلب الدم، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsCancelling(false);
    }
  };

  const handleCloseFulfilled = async (requestId: string) => {
    if (closingRequestId) return;
    setCloseError(null);
    setClosingRequestId(requestId);

    try {
      const res = await closeBloodRequest(requestId);
      setRequests((prev) =>
        sortNewestFirst(
          prev.map((item) =>
            item.id === res.bloodRequest.id ? res.bloodRequest : item
          )
        )
      );
      showStatusMessage(res.message || 'تم إغلاق طلب الدم المكتمل بنجاح.');
    } catch (err: any) {
      if (err?.handled) return;
      setCloseError(
        toArabicError(err, 'تعذر إغلاق طلب الدم، يرجى المحاولة مجددًا.')
      );
    } finally {
      setClosingRequestId(null);
    }
  };

  const filterTabs: { key: StatusFilter; label: string }[] = [
    { key: 'ALL', label: 'الكل' },
    { key: 'OPEN', label: 'مفتوح' },
    { key: 'CANCELLED', label: 'ملغى' },
  ];

  return (
    <Card className="bg-surface border-border-subtle shadow-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h3 className="text-lg font-bold text-ink flex items-center gap-2">
            <BellRing className="w-5 h-5 text-primary-600 shrink-0" />
            <span>طلبات الدم</span>
          </h3>
          <p className="text-xs sm:text-sm text-ink-helper leading-relaxed">
            تسجيل ومتابعة طلبات الدم الخاصة بالمؤسسة
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => loadRequests('refresh', statusFilter)}
            disabled={isLoading || isRefreshing}
            className="min-h-[44px] shrink-0"
            icon={
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'motion-safe:animate-spin' : ''}`}
              />
            }
          >
            {isRefreshing ? 'جاري التحديث...' : 'تحديث'}
          </Button>

          {canCreate && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setCreateError(null);
                setIsCreateOpen(true);
              }}
              icon={<Plus className="w-4 h-4" />}
              className="min-h-[44px] shrink-0"
            >
              إنشاء طلب دم
            </Button>
          )}
        </div>
      </div>

      <CardContent className="p-5 sm:p-6 space-y-5">
        {/* Permanent honest phase notice */}
        <Alert variant="warning">{BLOOD_REQUEST_PANEL_NOTICE}</Alert>

        {/* Suspended org notice */}
        {isSuspended && !canCreate && (
          <div className="text-xs sm:text-sm font-semibold text-danger-700 bg-danger-50 border border-danger-200 rounded-xl px-4 py-3 space-y-1">
            <p>لا يمكن إنشاء طلبات جديدة أثناء تعليق التوثيق.</p>
            <p>{SUSPENDED_RESPONSES_NOTICE}</p>
          </div>
        )}

        {/* Live feedback region */}
        <div role="status" aria-live="polite" className="min-h-0">
          {statusMessage && (
            <div className="p-3.5 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-opacity motion-reduce:transition-none">
              <CheckCircle2 className="w-4 h-4 text-success-500 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {/* Warning feedback after FAILED/SKIPPED dispatch */}
        {warningFeedback && (
          <Alert variant="warning">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span>{warningFeedback.message}</span>
              {warningFeedback.showRetry && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  isLoading={isRetryingCreateAlerts}
                  disabled={isRetryingCreateAlerts}
                  onClick={handleRetryWarningAlerts}
                  icon={<Send className="w-3.5 h-3.5" />}
                  className="min-h-[44px] text-xs shrink-0"
                >
                  إعادة محاولة إرسال التنبيهات
                </Button>
              )}
            </div>
          </Alert>
        )}

        {/* Close request error */}
        {closeError && (
          <Alert variant="danger" title="تعذر إغلاق الطلب">
            <p className="text-xs break-words [overflow-wrap:anywhere]">{closeError}</p>
          </Alert>
        )}

        {/* Status Filter */}
        <div
          role="group"
          aria-label="تصفية طلبات الدم حسب الحالة"
          className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-app border border-border-subtle"
        >
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.key)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                  active
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content states */}
        {isLoading ? (
          <BloodRequestsSkeleton />
        ) : loadError ? (
          <Alert variant="danger" title="تعذر تحميل طلبات الدم">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
              <p className="text-xs break-words [overflow-wrap:anywhere]">
                {loadError}
              </p>
              <Button
                size="md"
                variant="outline"
                onClick={() => loadRequests('initial', statusFilter)}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                className="min-h-[44px]"
              >
                إعادة المحاولة
              </Button>
            </div>
          </Alert>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-app border border-dashed border-border-subtle space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-surface border border-border-subtle text-ink-muted flex items-center justify-center mx-auto">
              <Inbox className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-ink">
              {statusFilter === 'ALL'
                ? 'لا توجد طلبات دم مسجّلة لهذه المؤسسة حاليًا.'
                : statusFilter === 'OPEN'
                ? 'لا توجد طلبات دم مفتوحة حاليًا.'
                : 'لا توجد طلبات دم ملغاة.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Grid Table (lg+ minimum 890px <= 910px inner width without horizontal clipping) */}
            <div className="hidden lg:block border border-border-subtle rounded-2xl bg-surface">
              <div
                role="row"
                className="grid grid-cols-[64px_156px_82px_minmax(120px,1fr)_152px_84px_176px] items-center gap-1.5 bg-app border-b border-border-subtle text-xs font-semibold text-ink-muted py-3.5 px-2.5 rounded-t-2xl"
              >
                <div role="columnheader" className="text-start">الفصيلة</div>
                <div role="columnheader" className="text-start">المؤكد / المطلوب</div>
                <div role="columnheader" className="text-start">الاستعجال</div>
                <div role="columnheader" className="text-start">نمط التطابق</div>
                <div role="columnheader" className="text-start">الحالة</div>
                <div role="columnheader" className="text-start">تاريخ التسجيل</div>
                <div role="columnheader" className="text-end">الإجراءات</div>
              </div>

              <div className="divide-y divide-border-divider">
                {requests.map((req) => {
                  const isExpanded =
                    !isSuspended &&
                    req.status === 'OPEN' &&
                    expandedRequestId === req.id;

                  return (
                    <Fragment key={req.id}>
                      <div className="hover:bg-app/60 transition-colors">
                        <div className="grid grid-cols-[64px_156px_82px_minmax(120px,1fr)_152px_84px_176px] items-center gap-1.5 py-3.5 px-2.5">
                          <div className="min-w-0">
                            <BloodTypeLabel
                              value={req.bloodType}
                              showBadge
                              variant="soft"
                              size="md"
                            />
                          </div>

                          <div className="text-xs whitespace-nowrap min-w-0">
                            <span className="font-bold text-ink">
                              {formatUnits(req.unitsConfirmed)}
                            </span>
                            <span className="text-ink-helper">
                              {' '}
                              / {formatUnits(req.unitsNeeded)}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <UrgencyBadge urgency={req.urgency} />
                          </div>

                          <div className="text-xs font-medium text-ink min-w-0 break-words">
                            {getCompatibilityModeLabel(req.compatibilityMode)}
                          </div>

                          <div className="min-w-0">
                            <div className="space-y-1">
                              <RequestStatusBadge status={req.status} />
                              {req.status === 'OPEN' && (
                                <span className="block text-xs text-ink-helper">
                                  الجولة {req.currentRound} من 4
                                </span>
                              )}
                              {req.status === 'CANCELLED' &&
                                req.cancellationReason && (
                                  <p
                                    className="text-xs text-ink-helper leading-relaxed line-clamp-2 break-words [overflow-wrap:anywhere]"
                                    title={req.cancellationReason}
                                  >
                                    السبب: {req.cancellationReason}
                                  </p>
                                )}
                            </div>
                          </div>

                          <div className="text-xs text-ink-helper min-w-0">
                            <span title={formatDateTime(req.createdAt)}>
                              {formatRelativeTime(req.createdAt)}
                            </span>
                          </div>

                          <div className="text-end min-w-0">
                            {req.status === 'OPEN' ? (
                              <div className="flex flex-col items-stretch gap-1.5">
                                {!isSuspended && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="md"
                                    aria-expanded={isExpanded}
                                    onClick={() =>
                                      setExpandedRequestId((prev) =>
                                        prev === req.id ? null : req.id
                                      )
                                    }
                                    icon={
                                      isExpanded ? (
                                        <ChevronUp className="w-4 h-4" />
                                      ) : (
                                        <ChevronDown className="w-4 h-4" />
                                      )
                                    }
                                    className="w-full min-h-[44px] px-3 text-xs"
                                  >
                                    الاستجابات والعروض
                                  </Button>
                                )}

                                <Button
                                  type="button"
                                  variant="outline"
                                  size="md"
                                  onClick={() => {
                                    setCancelError(null);
                                    setCancellingItem(req);
                                  }}
                                  icon={
                                    <XCircle className="w-4 h-4 text-danger-700" />
                                  }
                                  className="w-full min-h-[44px] px-3 border-danger-200 text-danger-700 hover:bg-danger-50 hover:text-danger-800 hover:border-danger-200 text-xs"
                                >
                                  إلغاء الطلب
                                </Button>
                              </div>
                            ) : req.status === 'FULFILLED' ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="md"
                                isLoading={closingRequestId === req.id}
                                disabled={
                                  closingRequestId !== null &&
                                  closingRequestId !== req.id
                                }
                                onClick={() => handleCloseFulfilled(req.id)}
                                icon={<Archive className="w-4 h-4" />}
                                className="w-full min-h-[44px] px-3 text-xs"
                              >
                                إغلاق الطلب
                              </Button>
                            ) : (
                              <span className="text-xs text-ink-helper">—</span>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-4 pb-4 pt-1 space-y-4">
                            <RequestDonorResponsesSection
                              requestId={req.id}
                              unitsNeeded={req.unitsNeeded}
                              unitsConfirmed={req.unitsConfirmed}
                              onAlertsRetried={() =>
                                setOrgRefreshSignal((prev) => prev + 1)
                              }
                              onRequestUpdated={() => loadRequests('refresh')}
                            />
                            <RequestOrgResponsesSection
                              requestId={req.id}
                              unitsNeeded={req.unitsNeeded}
                              unitsConfirmed={req.unitsConfirmed}
                              refreshSignal={orgRefreshSignal}
                              onRequestUpdated={() => loadRequests('refresh')}
                            />
                          </div>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            </div>

            {/* Mobile & Tablet Cards */}
            <div className="block lg:hidden space-y-3">
              {requests.map((req) => {
                const isExpanded =
                  !isSuspended &&
                  req.status === 'OPEN' &&
                  expandedRequestId === req.id;

                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-xl bg-surface border border-border-subtle space-y-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <BloodTypeLabel
                        value={req.bloodType}
                        showBadge
                        variant="soft"
                        size="md"
                      />
                      <div className="flex items-center gap-2">
                        {req.status === 'OPEN' && (
                          <span className="text-xs text-ink-helper font-medium">
                            الجولة {req.currentRound} / 4
                          </span>
                        )}
                        <RequestStatusBadge status={req.status} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-ink-muted font-medium">
                        المؤكد / المطلوب:
                      </span>
                      <span className="font-bold text-ink">
                        {formatUnits(req.unitsConfirmed)} /{' '}
                        {formatUnits(req.unitsNeeded)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-ink-muted font-medium">
                        الاستعجال:
                      </span>
                      <UrgencyBadge urgency={req.urgency} />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-ink-muted font-medium">
                        نمط التطابق:
                      </span>
                      <span className="font-semibold text-ink">
                        {getCompatibilityModeLabel(req.compatibilityMode)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-ink-helper">
                      <span>تاريخ التسجيل:</span>
                      <span title={formatDateTime(req.createdAt)}>
                        {formatRelativeTime(req.createdAt)}
                      </span>
                    </div>

                    {req.status === 'CANCELLED' && req.cancellationReason && (
                      <div className="p-2.5 rounded-xl bg-app border border-border-subtle text-xs text-ink-muted break-words [overflow-wrap:anywhere]">
                        <span className="font-semibold text-ink">سبب الإلغاء: </span>
                        {req.cancellationReason}
                      </div>
                    )}

                    {req.status === 'OPEN' && (
                      <div className="pt-2.5 border-t border-border-divider space-y-2">
                        {!isSuspended && (
                          <Button
                            type="button"
                            variant="outline"
                            size="md"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedRequestId((prev) =>
                                prev === req.id ? null : req.id
                              )
                            }
                            icon={
                              isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <Users className="w-4 h-4" />
                              )
                            }
                            className="w-full min-h-[44px] text-xs"
                          >
                            الاستجابات والعروض
                          </Button>
                        )}

                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          onClick={() => {
                            setCancelError(null);
                            setCancellingItem(req);
                          }}
                          icon={<XCircle className="w-4 h-4 text-danger-700" />}
                          className="w-full min-h-[44px] border-danger-200 text-danger-700 hover:bg-danger-50 hover:text-danger-800 hover:border-danger-200 text-xs"
                        >
                          إلغاء الطلب
                        </Button>
                      </div>
                    )}

                    {req.status === 'FULFILLED' && (
                      <div className="pt-2.5 border-t border-border-divider">
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          isLoading={closingRequestId === req.id}
                          disabled={
                            closingRequestId !== null &&
                            closingRequestId !== req.id
                          }
                          onClick={() => handleCloseFulfilled(req.id)}
                          icon={<Archive className="w-4 h-4" />}
                          className="w-full min-h-[44px] text-xs"
                        >
                          إغلاق الطلب
                        </Button>
                      </div>
                    )}

                    {isExpanded && (
                      <div className="space-y-4">
                        <RequestDonorResponsesSection
                          requestId={req.id}
                          unitsNeeded={req.unitsNeeded}
                          unitsConfirmed={req.unitsConfirmed}
                          onAlertsRetried={() =>
                            setOrgRefreshSignal((prev) => prev + 1)
                          }
                          onRequestUpdated={() => loadRequests('refresh')}
                        />
                        <RequestOrgResponsesSection
                          requestId={req.id}
                          unitsNeeded={req.unitsNeeded}
                          unitsConfirmed={req.unitsConfirmed}
                          refreshSignal={orgRefreshSignal}
                          onRequestUpdated={() => loadRequests('refresh')}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>

      <BloodRequestCreateDialog
        isOpen={isCreateOpen}
        isSubmitting={isCreating}
        serverError={createError}
        onClose={() => {
          setIsCreateOpen(false);
          setCreateError(null);
        }}
        onSubmit={handleCreateSubmit}
      />

      <BloodRequestCancelDialog
        isOpen={cancellingItem !== null}
        request={cancellingItem}
        isSubmitting={isCancelling}
        serverError={cancelError}
        onClose={() => {
          setCancellingItem(null);
          setCancelError(null);
        }}
        onConfirm={handleCancelConfirm}
      />
    </Card>
  );
};
