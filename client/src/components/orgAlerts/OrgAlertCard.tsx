import { useState, type FC } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock,
  Droplet,
  Hospital,
  Info,
  MapPin,
  Phone,
  Send,
  Timer,
  XCircle,
} from 'lucide-react';
import type { UrgencyLevel, RequestStatus } from '../../types/bloodRequest';
import type { OrgAlertItem, OrgAlertResponseStatus } from '../../types/orgAlert';
import {
  getCompatibilityModeLabel,
  getRequestStatusLabel,
  getUrgencyLabel,
} from '../../lib/bloodRequestLabels';
import {
  getAlertReadStatusLabel,
  getDistanceKmParts,
} from '../../lib/donorAlertLabels';
import { getOrgResponseStatusLabel } from '../../lib/orgAlertLabels';
import { getOrganizationTypeLabel } from '../donorAlerts/donorAlertHelpers';
import {
  formatDateTime,
  formatRelativeTime,
  formatUnits,
} from '../../lib/formatters';
import { formatWilayaWithCode } from '../../lib/wilayas';
import { BloodTypeLabel, Button } from '../ui';
import { getOrgAlertActionState } from './orgAlertHelpers';

export interface OrgAlertCardProps {
  alert: OrgAlertItem;
  isSuspended: boolean;
  isBusy: boolean;
  isRejectingThis: boolean;
  onMarkRead: (alertId: string) => void;
  onOpenOffer: (alert: OrgAlertItem) => void;
  onReject: (alertId: string) => void;
}

const URGENCY_BADGE_MAP: Record<UrgencyLevel, { className: string; icon: JSX.Element }> = {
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
    className: 'bg-surface-muted text-ink-muted border-border-subtle',
    icon: <Info className="w-3.5 h-3.5 text-ink-muted shrink-0" />,
  },
};

const REQUEST_STATUS_MAP: Record<RequestStatus, { className: string; icon: JSX.Element }> = {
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

const MY_RESPONSE_MAP: Record<
  OrgAlertResponseStatus,
  { className: string; icon: JSX.Element }
> = {
  PENDING: {
    className: 'bg-warning-50 text-warning-800 border-warning-200',
    icon: <Clock className="w-3.5 h-3.5 text-warning-800 shrink-0" />,
  },
  OFFERED: {
    className: 'bg-info-50 text-info-700 border-info-200',
    icon: <Send className="w-3.5 h-3.5 text-info-700 shrink-0" />,
  },
  RESERVED: {
    className: 'bg-secondary-50 text-secondary-700 border-secondary-200',
    icon: <Timer className="w-3.5 h-3.5 text-secondary-700 shrink-0" />,
  },
  CONFIRMED: {
    className: 'bg-success-50 text-success-700 border-success-200',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-success-700 shrink-0" />,
  },
  REJECTED: {
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <XCircle className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
  },
  CANCELLED: {
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <XCircle className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
  },
  EXPIRED: {
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <Clock className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
  },
};

export const OrgAlertCard: FC<OrgAlertCardProps> = ({
  alert,
  isSuspended,
  isBusy,
  isRejectingThis,
  onMarkRead,
  onOpenOffer,
  onReject,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const isUnread = alert.readAt === null;
  const urgencyBadge = URGENCY_BADGE_MAP[alert.urgency];
  const requestStatusBadge = REQUEST_STATUS_MAP[alert.status];
  const myResponseBadge = MY_RESPONSE_MAP[alert.myResponse.status];
  const distanceParts = getDistanceKmParts(alert.distanceKm);
  const actionState = getOrgAlertActionState(alert, isSuspended);

  const handleToggleDetails = () => {
    const nextExpanded = !isExpanded;
    setIsExpanded(nextExpanded);
    if (nextExpanded && isUnread) {
      onMarkRead(alert.alertId);
    }
  };

  return (
    <article
      className={`rounded-2xl bg-surface border p-4 sm:p-5 shadow-card space-y-4 transition-colors motion-reduce:transition-none ${
        isUnread ? 'border-primary-200' : 'border-border-subtle'
      }`}
    >
      {/* Top Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border-divider">
        <div className="flex flex-wrap items-center gap-2">
          <BloodTypeLabel value={alert.bloodType} showBadge variant="soft" size="md" />

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${urgencyBadge.className}`}
          >
            {urgencyBadge.icon}
            <span>{getUrgencyLabel(alert.urgency)}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${requestStatusBadge.className}`}
          >
            {requestStatusBadge.icon}
            <span>{getRequestStatusLabel(alert.status)}</span>
          </span>

          {isUnread && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-50 border border-primary-200 text-primary-700 text-xs font-bold whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-primary-600" aria-hidden="true" />
              <span>{getAlertReadStatusLabel(alert.readAt)}</span>
            </span>
          )}
        </div>

        <span
          className="text-xs text-ink-helper whitespace-nowrap"
          title={formatDateTime(alert.sentAt)}
        >
          وصل {formatRelativeTime(alert.sentAt)}
        </span>
      </div>

      {/* Requesting Organization & Units */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h4 className="text-sm sm:text-base font-bold text-ink min-w-0 max-w-full break-words [overflow-wrap:anywhere]">
              <bdi
                dir="auto"
                className="inline-block max-w-full break-words [overflow-wrap:anywhere]"
              >
                {alert.requestingOrganization.name}
              </bdi>
            </h4>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold whitespace-nowrap">
              {alert.requestingOrganization.type === 'HOSPITAL' ? (
                <Hospital className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              ) : (
                <Droplet className="w-3.5 h-3.5 text-primary-600 shrink-0" />
              )}
              <span>{getOrganizationTypeLabel(alert.requestingOrganization.type)}</span>
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${myResponseBadge.className}`}
          >
            {myResponseBadge.icon}
            <span>{getOrgResponseStatusLabel(alert.myResponse.status)}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-app border border-border-subtle flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-ink-muted shrink-0" />
            <div className="min-w-0">
              <span className="block text-ink-helper">المسافة</span>
              <span className="font-bold text-ink">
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
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-app border border-border-subtle flex items-center gap-2 min-w-0">
            <Phone className="w-4 h-4 text-ink-muted shrink-0" />
            <div className="min-w-0">
              <span className="block text-ink-helper">هاتف المؤسسة الطالبة</span>
              <bdi dir="ltr" className="font-bold text-ink">
                {alert.requestingOrganization.phone}
              </bdi>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-app border border-border-subtle min-w-0">
            <span className="block text-ink-helper">المؤكد / المطلوب</span>
            <span className="font-bold text-ink">
              {formatUnits(alert.unitsConfirmed)} / {formatUnits(alert.unitsNeeded)}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-app border border-border-subtle min-w-0">
            <span className="block text-ink-helper">نمط التطابق</span>
            <span className="font-bold text-ink">
              {getCompatibilityModeLabel(alert.compatibilityMode)}
            </span>
          </div>
        </div>

        {/* Compatible Net Stock Chips */}
        {alert.compatibleStock.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-ink-muted font-medium">رصيدكم الصافي المتوافق:</span>
            {alert.compatibleStock.map((item) => (
              <span
                key={item.bloodType}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-muted border border-border-subtle text-ink font-medium"
              >
                <BloodTypeLabel value={item.bloodType} size="sm" />
                <span>: {formatUnits(item.netAvailable)}</span>
              </span>
            ))}
          </div>
        )}

        {/* Current Offer / Reservation Info */}
        {alert.myResponse.bloodType &&
          alert.myResponse.unitsOffered !== null &&
          alert.myResponse.status !== 'REJECTED' && (
            <div className="p-3 rounded-xl bg-secondary-50 border border-secondary-200 text-secondary-800 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">عرض مؤسستك:</span>
                <span>{formatUnits(alert.myResponse.unitsOffered)} من فصيلة</span>
                <BloodTypeLabel value={alert.myResponse.bloodType} size="sm" />
              </div>
              {alert.myResponse.status === 'RESERVED' && alert.myResponse.expiresAt && (
                <span className="font-semibold">
                  محجوز حتى {formatDateTime(alert.myResponse.expiresAt)}
                </span>
              )}
            </div>
          )}

        {/* Cancellation Box */}
        {alert.status === 'CANCELLED' && (
          <div className="p-3.5 rounded-xl bg-surface-muted border border-border-subtle text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-ink">أُلغي هذا الطلب من المؤسسة الطالبة</span>
              {alert.cancelledAt && (
                <span className="text-ink-helper">{formatDateTime(alert.cancelledAt)}</span>
              )}
            </div>
            {alert.cancellationReason && (
              <p className="text-ink-muted leading-relaxed break-words [overflow-wrap:anywhere]">
                <span className="font-semibold text-ink">السبب: </span>
                {alert.cancellationReason}
              </p>
            )}
          </div>
        )}

        {/* Expandable Details */}
        {isExpanded && (
          <div className="p-3.5 rounded-xl bg-app border border-border-subtle text-xs space-y-1.5 text-ink-muted">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>الولاية:</span>
              <span className="font-semibold text-ink">
                {formatWilayaWithCode(alert.requestingOrganization.wilayaCode)}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>وصول التنبيه:</span>
              <span className="font-semibold text-ink">
                {formatDateTime(alert.sentAt)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="pt-2 border-t border-border-divider flex flex-wrap items-center justify-between gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="md"
          onClick={handleToggleDetails}
          aria-expanded={isExpanded}
          icon={
            isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )
          }
          className="min-h-[44px] text-xs"
        >
          {isExpanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {actionState.canReject && actionState.rejectButtonLabel && (
            <Button
              type="button"
              variant="outline"
              size="md"
              isLoading={isRejectingThis}
              disabled={isBusy && !isRejectingThis}
              onClick={() => {
                if (isUnread) onMarkRead(alert.alertId);
                onReject(alert.alertId);
              }}
              className="min-h-[44px] text-xs"
            >
              {actionState.rejectButtonLabel}
            </Button>
          )}

          {actionState.canOffer && actionState.offerButtonLabel ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isBusy}
              onClick={() => {
                if (isUnread) onMarkRead(alert.alertId);
                onOpenOffer(alert);
              }}
              icon={<Send className="w-3.5 h-3.5" />}
              className="min-h-[44px] text-xs"
            >
              {actionState.offerButtonLabel}
            </Button>
          ) : (
            actionState.offerDisabledReason && (
              <span className="text-xs font-medium text-warning-800 bg-warning-50 border border-warning-200 px-3 py-2 rounded-xl">
                {actionState.offerDisabledReason}
              </span>
            )
          )}
        </div>
      </div>
    </article>
  );
};
