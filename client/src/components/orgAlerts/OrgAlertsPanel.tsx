import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import { BellRing, CheckCircle2, Inbox, RefreshCw } from 'lucide-react';
import type { BloodType } from '../../types/auth';
import type { OrgAlertItem } from '../../types/orgAlert';
import {
  fetchOrgAlerts,
  markOrgAlertRead,
  respondToOrgAlert,
} from '../../lib/orgAlertApi';
import { toArabicError } from '../../lib/errors';
import { Alert, Badge, Button, Card, CardContent } from '../ui';
import { formatUnreadCountLabel } from '../donorAlerts/donorAlertHelpers';
import { OrgAlertCard } from './OrgAlertCard';
import { OrgOfferDialog } from './OrgOfferDialog';
import {
  countUnreadOrgAlerts,
  ORG_ALERTS_BANNER_TEXT,
  ORG_ALERTS_EMPTY_TEXT,
} from './orgAlertHelpers';

const VISIBILITY_REFETCH_MIN_MS = 30_000;

export interface OrgAlertsPanelProps {
  isSuspended?: boolean;
}

const OrgAlertsSkeleton: FC = () => (
  <div
    className="space-y-3 animate-pulse motion-reduce:animate-none"
    aria-busy="true"
    aria-label="جاري تحميل طلبات المؤسسات الواردة"
  >
    {[1, 2].map((i) => (
      <div
        key={i}
        className="h-36 rounded-2xl bg-surface-muted border border-border-subtle"
      />
    ))}
  </div>
);

export const OrgAlertsPanel: FC<OrgAlertsPanelProps> = ({ isSuspended = false }) => {
  const [alerts, setAlerts] = useState<OrgAlertItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [offerTarget, setOfferTarget] = useState<OrgAlertItem | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [rejectingAlertId, setRejectingAlertId] = useState<string | null>(null);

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
        const res = await fetchOrgAlerts();
        setAlerts(res.alerts || []);
        lastFetchedAtRef.current = Date.now();
      } catch (err: any) {
        if (err?.handled) return;
        setLoadError(
          toArabicError(err, 'تعذر تحميل التنبيهات الواردة، يرجى المحاولة مجددًا.')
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
      const res = await markOrgAlertRead(alertId);
      setAlerts((prev) =>
        prev.map((item) =>
          item.alertId === alertId
            ? { ...item, readAt: res.alert.readAt }
            : item
        )
      );
    } catch {
      readAttemptedRef.current.delete(alertId);
    }
  };

  const handleConfirmOffer = async (
    alertId: string,
    bloodType: BloodType,
    unitsOffered: number
  ) => {
    setModalError(null);
    setActionError(null);
    setIsSubmitting(true);

    try {
      await respondToOrgAlert(alertId, {
        action: 'OFFER',
        bloodType,
        unitsOffered,
      });
      setOfferTarget(null);
      await loadAlerts('refresh');
      showStatusFeedback('تم إرسال عرض المؤسسة بنجاح.');
    } catch (err: any) {
      if (err?.handled) {
        setOfferTarget(null);
        return;
      }
      setModalError(
        toArabicError(err, 'تعذر إرسال العرض، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (alertId: string) => {
    if (isSubmitting || rejectingAlertId) return;
    setActionError(null);
    setRejectingAlertId(alertId);

    try {
      await respondToOrgAlert(alertId, { action: 'REJECT' });
      await loadAlerts('refresh');
      showStatusFeedback('تم تسجيل اعتذار المؤسسة عن الطلب.');
    } catch (err: any) {
      if (err?.handled) return;
      setActionError(
        toArabicError(err, 'تعذر تسجيل الاعتذار، يرجى المحاولة مجددًا.')
      );
    } finally {
      setRejectingAlertId(null);
    }
  };

  const unreadCount = countUnreadOrgAlerts(alerts);
  const isBusy = isSubmitting || rejectingAlertId !== null;

  return (
    <Card className="bg-surface border-border-subtle shadow-card rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BellRing className="w-5 h-5 text-primary-600 shrink-0" />
            <h3 className="text-lg font-bold text-ink">
              الطلبات الواردة من المؤسسات الأخرى
            </h3>
            {unreadCount > 0 && (
              <Badge variant="primary" size="sm">
                {formatUnreadCountLabel(unreadCount)}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-ink-helper">
            طلبات الدم المتوافقة مع رصيد مؤسستك لتقديم عروض التزويد
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          isLoading={isRefreshing}
          disabled={isLoading || isBusy}
          onClick={() => loadAlerts('refresh')}
          icon={<RefreshCw className="w-4 h-4" />}
          className="min-h-[44px] text-xs self-start sm:self-auto"
        >
          تحديث القائمة
        </Button>
      </div>

      <CardContent className="p-5 sm:p-6 space-y-4">
        <Alert variant="info">{ORG_ALERTS_BANNER_TEXT}</Alert>

        <div role="status" aria-live="polite" className="min-h-0">
          {statusMessage && (
            <div className="p-3.5 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success-700 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {actionError && (
          <Alert variant="danger" title="تعذر تنفيذ الإجراء">
            <p className="text-xs break-words [overflow-wrap:anywhere]">
              {actionError}
            </p>
          </Alert>
        )}

        {isLoading ? (
          <OrgAlertsSkeleton />
        ) : loadError ? (
          <Alert variant="danger" title="تعذر تحميل الطلبات الواردة">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
              <p className="text-xs break-words [overflow-wrap:anywhere]">
                {loadError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => loadAlerts('initial')}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                className="min-h-[44px]"
              >
                إعادة المحاولة
              </Button>
            </div>
          </Alert>
        ) : alerts.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-border-subtle bg-app/50 space-y-2">
            <Inbox className="w-8 h-8 text-ink-helper mx-auto" />
            <p className="text-sm font-medium text-ink-muted">{ORG_ALERTS_EMPTY_TEXT}</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {alerts.map((alert) => (
              <OrgAlertCard
                key={alert.alertId}
                alert={alert}
                isSuspended={isSuspended}
                isBusy={isBusy}
                isRejectingThis={rejectingAlertId === alert.alertId}
                onMarkRead={handleMarkRead}
                onOpenOffer={(target) => {
                  setModalError(null);
                  setOfferTarget(target);
                }}
                onReject={handleReject}
              />
            ))}
          </div>
        )}
      </CardContent>

      <OrgOfferDialog
        isOpen={offerTarget !== null}
        alert={offerTarget}
        isSubmitting={isSubmitting}
        serverError={modalError}
        onClose={() => setOfferTarget(null)}
        onConfirm={handleConfirmOffer}
      />
    </Card>
  );
};
