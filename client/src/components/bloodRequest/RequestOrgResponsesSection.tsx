import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Droplet,
  Hospital,
  MapPin,
  Phone,
  RefreshCw,
  Timer,
} from 'lucide-react';
import type {
  OrgResponseListItem,
  ReceiptDisposition,
  RequestOrgResponsesResponse,
} from '../../types/orgResponse';
import {
  fetchRequestOrgResponses,
  reserveOrgOffer,
  confirmOrgOfferReceipt,
} from '../../lib/orgResponseApi';
import { getDistanceKmParts } from '../../lib/donorAlertLabels';
import { getOrgResponseStatusLabel } from '../../lib/orgAlertLabels';
import { getOrganizationTypeLabel } from '../donorAlerts/donorAlertHelpers';
import { toArabicError } from '../../lib/errors';
import {
  formatDateTime,
  formatOrgsCount,
  formatRelativeTime,
  formatUnits,
} from '../../lib/formatters';
import { formatWilayaWithCode } from '../../lib/wilayas';
import { Alert, BloodTypeLabel, Button } from '../ui';
import { ConfirmReceiptDialog } from './ConfirmReceiptDialog';

const VISIBILITY_REFETCH_MIN_MS = 30_000;

export interface RequestOrgResponsesSectionProps {
  requestId: string;
  unitsNeeded: number;
  unitsConfirmed: number;
  refreshSignal?: number;
  onRequestUpdated?: () => void;
}

const STATUS_BADGE_MAP: Record<OrgResponseListItem['status'], string> = {
  OFFERED: 'bg-info-50 text-info-700 border-info-200',
  RESERVED: 'bg-secondary-50 text-secondary-700 border-secondary-200',
  CONFIRMED: 'bg-success-50 text-success-700 border-success-200',
  EXPIRED: 'bg-slate-100 text-slate-700 border-slate-200',
  REJECTED: 'bg-slate-100 text-slate-700 border-slate-200',
  CANCELLED: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const RequestOrgResponsesSection: FC<RequestOrgResponsesSectionProps> = ({
  requestId,
  unitsNeeded,
  unitsConfirmed,
  refreshSignal = 0,
  onRequestUpdated,
}) => {
  const [data, setData] = useState<RequestOrgResponsesResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [reservingId, setReservingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmDialogItem, setConfirmDialogItem] =
    useState<OrgResponseListItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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
        const res = await fetchRequestOrgResponses(requestId);
        setData(res);
        lastFetchedAtRef.current = Date.now();
      } catch (err: any) {
        if (err?.handled) return;
        setLoadError(
          toArabicError(
            err,
            'تعذر تحميل عروض المؤسسات، يرجى المحاولة مجددًا.'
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
    if (refreshSignal > 0) {
      loadResponses('refresh');
    }
  }, [refreshSignal, loadResponses]);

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

  const handleReserve = async (responseId: string) => {
    if (reservingId || confirmingId) return;
    setActionError(null);
    setStatusMessage(null);
    setReservingId(responseId);

    try {
      const res = await reserveOrgOffer(requestId, responseId);
      setStatusMessage(
        res.message || 'تم حجز عرض المؤسسة مؤقتًا لمدة 60 دقيقة.'
      );
      await loadResponses('refresh');
    } catch (err: any) {
      if (err?.handled) return;
      setActionError(
        toArabicError(err, 'تعذر حجز عرض المؤسسة، يرجى المحاولة مجددًا.')
      );
    } finally {
      setReservingId(null);
    }
  };

  const handleConfirmReceipt = async (
    responseId: string,
    disposition: ReceiptDisposition
  ) => {
    if (reservingId || confirmingId) return;
    setActionError(null);
    setStatusMessage(null);
    setConfirmingId(responseId);

    try {
      const res = await confirmOrgOfferReceipt(requestId, responseId, disposition);
      setConfirmDialogItem(null);
      setStatusMessage(
        res.message || 'تم تأكيد استلام الوحدات واقتطاعها من المخزون بنجاح.'
      );
      await loadResponses('refresh');
      onRequestUpdated?.();
    } catch (err: any) {
      if (err?.handled) return;
      setConfirmDialogItem(null);
      setActionError(
        toArabicError(err, 'تعذر تأكيد استلام الوحدات، يرجى المحاولة مجددًا.')
      );
    } finally {
      setConfirmingId(null);
    }
  };

  const remainingCapacity = data
    ? Math.max(0, unitsNeeded - unitsConfirmed - data.summary.unitsReservedActive)
    : Math.max(0, unitsNeeded - unitsConfirmed);

  return (
    <div className="p-4 rounded-2xl bg-app border border-border-subtle space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-secondary-700 shrink-0" />
          <h4 className="text-sm font-bold text-ink">
            عروض المؤسسات والحجز المؤقت
          </h4>
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => loadResponses('refresh')}
          disabled={isLoading || isRefreshing || reservingId !== null}
          icon={
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isRefreshing ? 'motion-safe:animate-spin' : ''
              }`}
            />
          }
          className="min-h-[44px] text-xs self-start sm:self-auto"
        >
          {isRefreshing ? 'جاري التحديث...' : 'تحديث العروض'}
        </Button>
      </div>

      {/* Live status feedback */}
      <div role="status" aria-live="polite" className="min-h-0">
        {statusMessage && (
          <div className="p-3 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-success-700 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {actionError && (
        <Alert variant="danger" title="تعذر إتمام الحجز">
          <p className="text-xs break-words [overflow-wrap:anywhere]">{actionError}</p>
        </Alert>
      )}

      {isLoading ? (
        <div
          className="space-y-2.5 animate-pulse motion-reduce:animate-none"
          aria-busy="true"
          aria-label="جاري تحميل عروض المؤسسات"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl bg-surface border border-border-subtle"
              />
            ))}
          </div>
        </div>
      ) : loadError ? (
        <Alert variant="danger" title="تعذر تحميل عروض المؤسسات">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mt-2">
            <p className="text-xs break-words [overflow-wrap:anywhere]">{loadError}</p>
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
          {/* Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-surface border border-border-subtle">
              <span className="block text-ink-helper">مؤسسات منبَّهة</span>
              <span className="text-base font-bold text-ink">
                {data.summary.alerted}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-border-subtle">
              <span className="block text-ink-helper">عروض مرسلة</span>
              <span className="text-base font-bold text-info-700">
                {data.summary.offered}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-border-subtle">
              <span className="block text-ink-helper">عروض محجوزة</span>
              <span className="text-base font-bold text-secondary-700">
                {data.summary.reserved}{' '}
                {data.summary.unitsReservedActive > 0 && (
                  <span className="text-xs font-medium text-ink-muted">
                    ({formatUnits(data.summary.unitsReservedActive)})
                  </span>
                )}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-border-subtle">
              <span className="block text-ink-helper">بانتظار / اعتذرت</span>
              <span className="text-base font-bold text-ink-muted">
                {data.summary.pending} / {data.summary.rejected}
              </span>
            </div>
          </div>

          {data.responses.length === 0 ? (
            <p className="text-xs text-ink-muted p-3.5 rounded-xl bg-surface border border-border-subtle">
              {data.summary.alerted > 0
                ? `تم تنبيه ${formatOrgsCount(data.summary.alerted)} داخل المنصة، ولم تصل عروض تزويد بعد.`
                : 'لم تُنبَّه أي مؤسسة متطابقة برصيد متاح لهذا الطلب بعد.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>العروض الواردة ({data.responses.length})</span>
                <span>
                  المتبقي القابل للحجز:{' '}
                  <strong className="text-ink">{formatUnits(remainingCapacity)}</strong>
                </span>
              </div>

              {data.responses.map((item) => {
                const distanceParts = getDistanceKmParts(item.distanceKm);
                const isReservingThis = reservingId === item.responseId;
                const canReserve =
                  item.status === 'OFFERED' &&
                  item.unitsOffered <= remainingCapacity;

                return (
                  <div
                    key={item.responseId}
                    className="p-3.5 rounded-xl bg-surface border border-border-subtle flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-sm font-bold text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                          <bdi dir="auto">{item.organizationName}</bdi>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium whitespace-nowrap">
                          {item.organizationType === 'HOSPITAL' ? (
                            <Hospital className="w-3 h-3 text-ink-muted shrink-0" />
                          ) : (
                            <Droplet className="w-3 h-3 text-primary-600 shrink-0" />
                          )}
                          <span>{getOrganizationTypeLabel(item.organizationType)}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${STATUS_BADGE_MAP[item.status]}`}
                        >
                          {item.status === 'RESERVED' ? (
                            <Timer className="w-3 h-3 shrink-0" />
                          ) : (
                            <Clock className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {item.isExpired && item.status === 'RESERVED'
                              ? 'حجز منتهي الصلاحية'
                              : getOrgResponseStatusLabel(item.status)}
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <BloodTypeLabel
                            value={item.bloodType}
                            showBadge
                            variant="soft"
                            size="sm"
                          />
                          <strong className="text-ink">
                            {formatUnits(item.unitsOffered)}
                          </strong>
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          {distanceParts.value ? (
                            <>
                              {distanceParts.prefix}{' '}
                              <bdi dir="ltr">{distanceParts.value}</bdi>{' '}
                              {distanceParts.unit}
                            </>
                          ) : (
                            distanceParts.prefix
                          )}
                        </span>

                        <span>{formatWilayaWithCode(item.wilayaCode)}</span>

                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          <bdi dir="ltr" className="font-semibold text-ink">
                            {item.phone}
                          </bdi>
                        </span>

                        <span title={formatDateTime(item.updatedAt)} className="text-ink-helper">
                          {formatRelativeTime(item.updatedAt)}
                        </span>
                      </div>

                      {item.status === 'RESERVED' && item.expiresAt && !item.isExpired && (
                        <p className="text-xs font-semibold text-secondary-700">
                          الحجز المؤقت صالح حتى {formatDateTime(item.expiresAt)} (لا يُخصم المخزون الفعلي إلا عند تأكيد الاستلام).
                        </p>
                      )}
                    </div>

                    {item.status === 'OFFERED' && (
                      <div className="shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          isLoading={isReservingThis}
                          disabled={
                            !canReserve ||
                            confirmingId !== null ||
                            (reservingId !== null && !isReservingThis)
                          }
                          onClick={() => handleReserve(item.responseId)}
                          icon={<Timer className="w-3.5 h-3.5" />}
                          className="w-full sm:w-auto min-h-[44px] text-xs"
                        >
                          {canReserve
                            ? 'حجز لمدة 60 دقيقة'
                            : 'يتجاوز المتبقي المطلوب'}
                        </Button>
                      </div>
                    )}

                    {item.status === 'RESERVED' && !item.isExpired && (
                      <div className="shrink-0">
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          isLoading={confirmingId === item.responseId}
                          disabled={
                            reservingId !== null ||
                            (confirmingId !== null && confirmingId !== item.responseId)
                          }
                          onClick={() => setConfirmDialogItem(item)}
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          className="w-full sm:w-auto min-h-[44px] text-xs"
                        >
                          تأكيد الاستلام الفعلي
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      <ConfirmReceiptDialog
        isOpen={confirmDialogItem !== null}
        item={confirmDialogItem}
        isSubmitting={confirmingId !== null}
        onClose={() => {
          if (!confirmingId) {
            setConfirmDialogItem(null);
          }
        }}
        onConfirm={(disposition) => {
          if (confirmDialogItem) {
            handleConfirmReceipt(confirmDialogItem.responseId, disposition);
          }
        }}
      />
    </div>
  );
};
