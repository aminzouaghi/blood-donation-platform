import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import {
  CheckCircle2,
  Eye,
  Phone,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import type {
  AcceptedDonorResponseItem,
  RequestDonorResponsesResponse,
} from '../../types/donorResponse';
import { retryRequestAlerts } from '../../lib/bloodRequestApi';
import {
  confirmDonorDonation,
  fetchRequestDonorResponses,
} from '../../lib/donorResponseApi';
import { getDistanceKmParts } from '../../lib/donorAlertLabels';
import { toArabicError } from '../../lib/errors';
import { formatDateTime, formatRelativeTime } from '../../lib/formatters';
import { Alert, BloodTypeLabel, Button } from '../ui';
import { DonorContactDialog } from './DonorContactDialog';
import {
  formatRetryAlertsFeedback,
  type RetryAlertFeedback,
} from './bloodRequestHelpers';

const VISIBILITY_REFETCH_MIN_MS = 30_000;

export interface RequestDonorResponsesSectionProps {
  requestId: string;
  unitsNeeded?: number;
  unitsConfirmed?: number;
  onAlertsRetried?: () => void;
  onRequestUpdated?: () => void;
}

export const RequestDonorResponsesSection: FC<
  RequestDonorResponsesSectionProps
> = ({
  requestId,
  unitsNeeded,
  unitsConfirmed,
  onAlertsRetried,
  onRequestUpdated,
}) => {
  const [data, setData] = useState<RequestDonorResponsesResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isRetryingDispatch, setIsRetryingDispatch] = useState<boolean>(false);
  const [confirmingDonationId, setConfirmingDonationId] = useState<string | null>(null);
  const [donationStatusMessage, setDonationStatusMessage] = useState<string | null>(null);
  const [donationError, setDonationError] = useState<string | null>(null);
  const [retryFeedback, setRetryFeedback] =
    useState<RetryAlertFeedback | null>(null);

  const [contactTarget, setContactTarget] =
    useState<AcceptedDonorResponseItem | null>(null);

  const lastFetchedAtRef = useRef<number>(0);

  const loadResponses = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const res = await fetchRequestDonorResponses(requestId);
        setData(res);
        lastFetchedAtRef.current = Date.now();
      } catch (err: any) {
        if (err?.handled) return;
        setLoadError(
          toArabicError(
            err,
            'تعذر تحميل استجابات المتبرعين، يرجى المحاولة مجددًا.'
          )
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [requestId]
  );

  useEffect(() => {
    loadResponses('initial');
  }, [loadResponses]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchedAtRef.current < VISIBILITY_REFETCH_MIN_MS) {
        return;
      }
      loadResponses('refresh');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadResponses]);

  const handleRetryDispatch = async () => {
    if (isRetryingDispatch) return;
    setIsRetryingDispatch(true);
    setRetryFeedback(null);

    try {
      const res = await retryRequestAlerts(requestId);
      setRetryFeedback(formatRetryAlertsFeedback(res.alerts));
      await loadResponses('refresh');
      onAlertsRetried?.();
    } catch (err: any) {
      if (err?.handled) return;
      setRetryFeedback({
        variant: 'warning',
        message: toArabicError(
          err,
          'تعذر إعادة محاولة إرسال التنبيهات، يرجى المحاولة مجددًا.'
        ),
      });
    } finally {
      setIsRetryingDispatch(false);
    }
  };

  const handleConfirmDonation = async (responseId: string) => {
    if (confirmingDonationId) return;
    setDonationError(null);
    setDonationStatusMessage(null);
    setConfirmingDonationId(responseId);

    try {
      const res = await confirmDonorDonation(requestId, responseId, 1);
      setDonationStatusMessage(res.message || 'تم تسجيل تبرع المتبرع بنجاح.');
      await loadResponses('refresh');
      onRequestUpdated?.();
    } catch (err: any) {
      if (err?.handled) return;
      setDonationError(
        toArabicError(err, 'تعذر تأكيد التبرع، يرجى المحاولة مجددًا.')
      );
    } finally {
      setConfirmingDonationId(null);
    }
  };

  const canConfirmMoreUnits =
    unitsNeeded === undefined ||
    unitsConfirmed === undefined ||
    unitsConfirmed < unitsNeeded;

  return (
    <div className="p-4 rounded-2xl bg-app border border-border-subtle space-y-4">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-secondary-700 shrink-0" />
          <h4 className="text-sm font-bold text-ink">استجابات المتبرعين</h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => loadResponses('refresh')}
            disabled={isLoading || isRefreshing || isRetryingDispatch}
            icon={
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isRefreshing ? 'motion-safe:animate-spin' : ''
                }`}
              />
            }
            className="min-h-[44px] text-xs"
          >
            {isRefreshing ? 'جاري التحديث...' : 'تحديث'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            isLoading={isRetryingDispatch}
            disabled={isLoading || isRefreshing || isRetryingDispatch}
            onClick={handleRetryDispatch}
            icon={<Send className="w-3.5 h-3.5" />}
            className="min-h-[44px] text-xs"
          >
            إعادة محاولة إرسال التنبيهات
          </Button>
        </div>
      </div>

      {/* Retry Dispatch Feedback */}
      {retryFeedback && (
        <div role="status" aria-live="polite">
          {retryFeedback.variant === 'success' ? (
            <div className="p-3 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success-500 shrink-0" />
              <span>{retryFeedback.message}</span>
            </div>
          ) : (
            <Alert variant="warning">{retryFeedback.message}</Alert>
          )}
        </div>
      )}

      {/* Donation Confirmation Feedback */}
      {donationStatusMessage && (
        <div role="status" aria-live="polite" className="p-3 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-success-700 shrink-0" />
          <span>{donationStatusMessage}</span>
        </div>
      )}
      {donationError && (
        <Alert variant="danger" title="تعذر تأكيد التبرع">
          <p className="text-xs break-words [overflow-wrap:anywhere]">{donationError}</p>
        </Alert>
      )}

      {/* Body States */}
      {isLoading ? (
        <div
          className="space-y-2.5 animate-pulse motion-reduce:animate-none"
          aria-busy="true"
          aria-label="جاري تحميل استجابات المتبرعين"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl bg-surface border border-border-subtle"
              />
            ))}
          </div>
          <div className="h-20 rounded-xl bg-surface border border-border-subtle" />
        </div>
      ) : loadError ? (
        <Alert variant="danger" title="تعذر تحميل الاستجابات">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mt-1.5">
            <p className="text-xs break-words [overflow-wrap:anywhere]">
              {loadError}
            </p>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => loadResponses('initial')}
              className="min-h-[44px] text-xs"
            >
              إعادة المحاولة
            </Button>
          </div>
        </Alert>
      ) : data ? (
        <div className="space-y-4">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-surface border border-border-subtle text-center">
              <span className="block text-xs text-ink-helper font-medium">
                نُبِّه
              </span>
              <span className="text-base font-bold text-ink">
                {data.summary.alerted}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-success-50 border border-success-200 text-center">
              <span className="block text-xs text-success-700 font-medium">
                وافق
              </span>
              <span className="text-base font-bold text-success-700">
                {data.summary.accepted}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-center">
              <span className="block text-xs text-slate-700 font-medium">
                اعتذر
              </span>
              <span className="text-base font-bold text-slate-700">
                {data.summary.declined}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-warning-50 border border-warning-200 text-center">
              <span className="block text-xs text-warning-800 font-medium">
                بانتظار الرد
              </span>
              <span className="text-base font-bold text-warning-800">
                {data.summary.pending}
              </span>
            </div>
          </div>

          {/* Accepted List */}
          {data.accepted.length === 0 ? (
            <p className="p-4 rounded-xl bg-surface border border-dashed border-border-subtle text-center text-xs font-medium text-ink-muted">
              لا توجد موافقات من المتبرعين على هذا الطلب حتى الآن.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.accepted.map((item) => {
                const distanceParts = getDistanceKmParts(item.distanceKm);
                return (
                  <div
                    key={item.responseId}
                    className="p-3.5 rounded-xl bg-surface border border-border-subtle flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3"
                  >
                    <div className="flex flex-wrap items-center gap-2.5 text-xs min-w-0">
                      <BloodTypeLabel
                        value={item.bloodType}
                        showBadge
                        variant="soft"
                        size="sm"
                      />

                      <span className="font-bold text-ink">
                        {distanceParts.value !== null ? (
                          <>
                            {distanceParts.prefix}{' '}
                            <bdi dir="ltr">{distanceParts.value}</bdi>{' '}
                            {distanceParts.unit}
                          </>
                        ) : (
                          distanceParts.prefix
                        )}
                      </span>

                      <span
                        title={formatDateTime(item.respondedAt)}
                        className="text-ink-helper"
                      >
                        {formatRelativeTime(item.respondedAt)}
                      </span>

                      {item.phoneDisclosed && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-info-50 border border-info-200 text-info-700 text-xs font-semibold whitespace-nowrap">
                          <Eye className="w-3.5 h-3.5 text-info-500 shrink-0" />
                          <span>اطّلعت مؤسستك على الرقم</span>
                        </span>
                      )}

                      {item.donationConfirmed && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-50 border border-success-200 text-success-700 text-xs font-semibold whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 text-success-700 shrink-0" />
                          <span>تم تأكيد التبرع</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => setContactTarget(item)}
                        icon={<Phone className="w-3.5 h-3.5" />}
                        className="w-full sm:w-auto min-h-[44px] text-xs shrink-0"
                      >
                        عرض رقم الهاتف
                      </Button>

                      {!item.donationConfirmed && canConfirmMoreUnits && (
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          isLoading={confirmingDonationId === item.responseId}
                          disabled={
                            confirmingDonationId !== null &&
                            confirmingDonationId !== item.responseId
                          }
                          onClick={() => handleConfirmDonation(item.responseId)}
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          className="w-full sm:w-auto min-h-[44px] text-xs shrink-0"
                        >
                          تأكيد التبرع (+1)
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      <DonorContactDialog
        isOpen={contactTarget !== null}
        requestId={requestId}
        response={contactTarget}
        onClose={() => setContactTarget(null)}
        onDisclosed={() => loadResponses('refresh')}
      />
    </div>
  );
};
