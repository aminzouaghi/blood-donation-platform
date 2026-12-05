import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import { BellRing, CheckCircle2, Inbox, RefreshCw } from 'lucide-react';
import type { DonorProfile } from '../../types/auth';
import type { DonorAlertItem } from '../../types/donorAlert';
import {
  fetchDonorAlerts,
  markDonorAlertRead,
  respondToDonorAlert,
} from '../../lib/donorAlertApi';
import { toArabicError } from '../../lib/errors';
import { Alert, Badge, Button, Card, CardContent } from '../ui';
import { DonorAcceptDialog } from './DonorAcceptDialog';
import { DonorAlertCard } from './DonorAlertCard';
import { DonorWithdrawDialog } from './DonorWithdrawDialog';
import {
  countUnreadDonorAlerts,
  DONOR_ALERTS_BANNER_TEXT,
  DONOR_ALERTS_EMPTY_TEXT,
  formatUnreadCountLabel,
} from './donorAlertHelpers';

const VISIBILITY_REFETCH_MIN_MS = 30_000;

export interface DonorAlertsPanelProps {
  donor: Pick<DonorProfile, 'isAvailable' | 'lastDonationDate'>;
}

const DonorAlertsSkeleton: FC = () => (
  <div
    className="space-y-3 animate-pulse motion-reduce:animate-none"
    aria-busy="true"
    aria-label="جاري تحميل طلبات التبرع الواردة"
  >
    {[1, 2].map((i) => (
      <div
        key={i}
        className="h-40 rounded-2xl bg-surface-muted border border-border-subtle"
      />
    ))}
  </div>
);

export const DonorAlertsPanel: FC<DonorAlertsPanelProps> = ({ donor }) => {
  const [alerts, setAlerts] = useState<DonorAlertItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [acceptTarget, setAcceptTarget] = useState<DonorAlertItem | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<DonorAlertItem | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [decliningAlertId, setDecliningAlertId] = useState<string | null>(null);

  const lastFetchedAtRef = useRef<number>(0);
  const statusTimerRef = useRef<number | null>(null);
  const readAttemptedRef = useRef<Set<string>>(new Set());

  const loadAlerts = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const res = await fetchDonorAlerts();
        setAlerts(res.alerts || []);
        lastFetchedAtRef.current = Date.now();
      } catch (err: any) {
        if (err?.handled) return;
        setLoadError(
          toArabicError(err, 'تعذر تحميل طلبات التبرع، يرجى المحاولة مجددًا.')
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadAlerts('initial');
  }, [loadAlerts]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchedAtRef.current < VISIBILITY_REFETCH_MIN_MS) {
        return;
      }
      loadAlerts('refresh');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadAlerts]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const showStatusFeedback = (message: string) => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setStatusMessage(message);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 6000);
  };

  const handleMarkRead = async (alertId: string) => {
    if (readAttemptedRef.current.has(alertId)) return;
    readAttemptedRef.current.add(alertId);

    try {
      const res = await markDonorAlertRead(alertId);
      setAlerts((prev) =>
        prev.map((item) =>
          item.alertId === alertId
            ? { ...item, readAt: res.alert.readAt }
            : item
        )
      );
    } catch {
      // Silent ignore per specification: failed read-marking must not surface an error.
      readAttemptedRef.current.delete(alertId);
    }
  };

  const handleDeclineImmediate = async (alertId: string) => {
    if (isSubmitting || decliningAlertId) return;
    setActionError(null);
    setDecliningAlertId(alertId);

    try {
      await respondToDonorAlert(alertId, { status: 'DECLINED' });
      await loadAlerts('refresh');
      showStatusFeedback('تم تسجيل اعتذارك عن طلب التبرع.');
    } catch (err: any) {
      if (err?.handled) return;
      setActionError(
        toArabicError(err, 'تعذر تسجيل الاعتذار، يرجى المحاولة مجددًا.')
      );
    } finally {
      setDecliningAlertId(null);
    }
  };

  const handleConfirmAccept = async (alertId: string) => {
    if (isSubmitting) return;
    setModalError(null);
    setActionError(null);
    setIsSubmitting(true);

    try {
      await respondToDonorAlert(alertId, { status: 'ACCEPTED' });
      await loadAlerts('refresh');
      setAcceptTarget(null);
      showStatusFeedback('تم تسجيل موافقتك على المشاركة بنجاح.');
    } catch (err: any) {
      if (err?.handled) return;
      setModalError(
        toArabicError(err, 'تعذر تسجيل الموافقة، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmWithdraw = async (alertId: string) => {
    if (isSubmitting) return;
    setModalError(null);
    setActionError(null);
    setIsSubmitting(true);

    try {
      await respondToDonorAlert(alertId, { status: 'DECLINED' });
      await loadAlerts('refresh');
      setWithdrawTarget(null);
      showStatusFeedback('تم سحب موافقتك بنجاح.');
    } catch (err: any) {
      if (err?.handled) return;
      setModalError(
        toArabicError(err, 'تعذر سحب الموافقة، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const unreadCount = countUnreadDonorAlerts(alerts);
  const isMutationBusy = isSubmitting || decliningAlertId !== null;

  return (
    <Card className="bg-surface border-border-subtle shadow-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-lg font-bold text-ink flex items-center gap-2">
              <BellRing className="w-5 h-5 text-primary-600 shrink-0" />
              <span>طلبات التبرع الواردة</span>
            </h3>
            <Badge
              variant={unreadCount > 0 ? 'primary-soft' : 'neutral'}
              size="sm"
            >
              {formatUnreadCountLabel(unreadCount)}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-ink-helper leading-relaxed">
            التنبيهات المطابقة لك داخل حسابك في المنصة
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => loadAlerts('refresh')}
          disabled={isLoading || isRefreshing || isMutationBusy}
          className="min-h-[44px] self-start sm:self-auto shrink-0"
          icon={
            <RefreshCw
              className={`w-4 h-4 ${
                isRefreshing ? 'motion-safe:animate-spin' : ''
              }`}
            />
          }
        >
          {isRefreshing ? 'جاري التحديث...' : 'تحديث'}
        </Button>
      </div>

      <CardContent className="p-5 sm:p-6 space-y-4">
        {/* Permanent honest notice */}
        <Alert variant="info">{DONOR_ALERTS_BANNER_TEXT}</Alert>

        {/* Live status feedback */}
        <div role="status" aria-live="polite" className="min-h-0">
          {statusMessage && (
            <div className="p-3.5 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-opacity motion-reduce:transition-none">
              <CheckCircle2 className="w-4 h-4 text-success-500 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {/* Action Error */}
        {actionError && (
          <Alert variant="danger" title="تعذر تنفيذ الإجراء">
            <p className="text-xs break-words [overflow-wrap:anywhere]">
              {actionError}
            </p>
          </Alert>
        )}

        {/* Content states */}
        {isLoading ? (
          <DonorAlertsSkeleton />
        ) : loadError ? (
          <Alert variant="danger" title="تعذر تحميل طلبات التبرع">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
              <p className="text-xs break-words [overflow-wrap:anywhere]">
                {loadError}
              </p>
              <Button
                size="md"
                variant="outline"
                onClick={() => loadAlerts('initial')}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                className="min-h-[44px]"
              >
                إعادة المحاولة
              </Button>
            </div>
          </Alert>
        ) : alerts.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-app border border-dashed border-border-subtle space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-surface border border-border-subtle text-ink-muted flex items-center justify-center mx-auto">
              <Inbox className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-ink max-w-md mx-auto leading-relaxed">
              {DONOR_ALERTS_EMPTY_TEXT}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {alerts.map((alert) => (
              <DonorAlertCard
                key={alert.alertId}
                alert={alert}
                donor={donor}
                isBusy={isMutationBusy}
                isDecliningThis={decliningAlertId === alert.alertId}
                onMarkRead={handleMarkRead}
                onOpenAccept={(item) => {
                  setModalError(null);
                  setAcceptTarget(item);
                }}
                onDecline={handleDeclineImmediate}
                onOpenWithdraw={(item) => {
                  setModalError(null);
                  setWithdrawTarget(item);
                }}
              />
            ))}
          </div>
        )}
      </CardContent>

      <DonorAcceptDialog
        isOpen={acceptTarget !== null}
        alert={acceptTarget}
        isSubmitting={isSubmitting}
        serverError={modalError}
        onClose={() => {
          setAcceptTarget(null);
          setModalError(null);
        }}
        onConfirm={handleConfirmAccept}
      />

      <DonorWithdrawDialog
        isOpen={withdrawTarget !== null}
        alert={withdrawTarget}
        isSubmitting={isSubmitting}
        serverError={modalError}
        onClose={() => {
          setWithdrawTarget(null);
          setModalError(null);
        }}
        onConfirm={handleConfirmWithdraw}
      />
    </Card>
  );
};
