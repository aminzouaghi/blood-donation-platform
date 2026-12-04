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
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { DonorProfile } from '../../types/auth';
import type {
  DonorAlertItem,
  DonorResponseStatus,
} from '../../types/donorAlert';
import type { RequestStatus, UrgencyLevel } from '../../types/bloodRequest';
import {
  getCompatibilityModeLabel,
  getRequestStatusLabel,
  getUrgencyLabel,
} from '../../lib/bloodRequestLabels';
import {
  getAlertReadStatusLabel,
  getDistanceKmParts,
  getDonorResponseStatusLabel,
} from '../../lib/donorAlertLabels';
import {
  formatDateTime,
  formatRelativeTime,
  formatUnits,
} from '../../lib/formatters';
import { formatWilayaWithCode } from '../../lib/wilayas';
import { BloodTypeLabel, Button } from '../ui';
import {
  buildPhoneDisclosedCardParts,
  getDonorAlertActionState,
  getOrganizationTypeLabel,
} from './donorAlertHelpers';

export interface DonorAlertCardProps {
  alert: DonorAlertItem;
  donor: Pick<DonorProfile, 'isAvailable' | 'lastDonationDate'>;
  isBusy: boolean;
  isDecliningThis: boolean;
  onMarkRead: (alertId: string) => void;
  onOpenAccept: (alert: DonorAlertItem) => void;
  onDecline: (alertId: string) => void;
  onOpenWithdraw: (alert: DonorAlertItem) => void;
}

const URGENCY_BADGE_MAP: Record<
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

const REQUEST_STATUS_MAP: Record<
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

const MY_RESPONSE_MAP: Record<
  DonorResponseStatus,
  { className: string; icon: JSX.Element }
> = {
  PENDING: {
    className: 'bg-warning-50 text-warning-800 border-warning-200',
    icon: <Clock className="w-3.5 h-3.5 text-warning-800 shrink-0" />,
  },
  ACCEPTED: {
    className: 'bg-success-50 text-success-700 border-success-200',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-success-700 shrink-0" />,
  },
  DECLINED: {
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <XCircle className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
  },
};

export const DonorAlertCard: FC<DonorAlertCardProps> = ({
  alert,
  donor,
  isBusy,
  isDecliningThis,
  onMarkRead,
  onOpenAccept,
  onDecline,
  onOpenWithdraw,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const isUnread = alert.readAt === null;
  const urgencyBadge = URGENCY_BADGE_MAP[alert.urgency];
  const requestStatusBadge = REQUEST_STATUS_MAP[alert.status];
  const myResponseBadge = MY_RESPONSE_MAP[alert.myResponse];
  const distanceParts = getDistanceKmParts(alert.distanceKm);
  const actionState = getDonorAlertActionState(alert, donor);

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
      {/* Top Row: Blood Type, Urgency, Unread Badge, Time */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border-divider">
        <div className="flex flex-wrap items-center gap-2">
          <BloodTypeLabel
            value={alert.bloodType}
            showBadge
            variant="soft"
            size="md"
          />

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${urgencyBadge.className}`}
          >
            {urgencyBadge.icon}
            <span>{getUrgencyLabel(alert.urgency)}</span>
          </span>

          {isUnread ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-50 border border-primary-200 text-primary-700 text-xs font-bold whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5 text-primary-600 shrink-0" />
              <span>جديد</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-ink-helper">
              {getAlertReadStatusLabel(alert.readAt)}
            </span>
          )}
        </div>

        <span
          title={formatDateTime(alert.sentAt)}
          className="text-xs font-medium text-ink-helper whitespace-nowrap"
        >
          {formatRelativeTime(alert.sentAt)}
        </span>
      </div>

      {/* Organization Info & Core Metadata */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h4 className="text-sm sm:text-base font-bold text-ink min-w-0 max-w-full break-words [overflow-wrap:anywhere]">
              <bdi
                dir="auto"
                className="inline-block max-w-full break-words [overflow-wrap:anywhere]"
              >
                {alert.organization.name}
              </bdi>
            </h4>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold whitespace-nowrap">
              {alert.organization.type === 'HOSPITAL' ? (
                <Hospital className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              ) : (
                <Droplet className="w-3.5 h-3.5 text-primary-600 shrink-0" />
              )}
              <span>{getOrganizationTypeLabel(alert.organization.type)}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-ink-muted min-w-0">
            <MapPin className="w-4 h-4 text-primary-600 shrink-0" />
            <span className="break-words [overflow-wrap:anywhere]">
              {formatWilayaWithCode(alert.organization.wilayaCode)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-ink-muted">
            <span className="font-medium">المسافة:</span>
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
          </div>

          <div className="flex items-center gap-1.5 text-ink-muted">
            <span className="font-medium">الوحدات:</span>
            <span className="font-bold text-ink">
              {formatUnits(alert.unitsConfirmed)} من أصل{' '}
              {formatUnits(alert.unitsNeeded)}
            </span>
          </div>
        </div>

        {/* Status Badges Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${requestStatusBadge.className}`}
          >
            {requestStatusBadge.icon}
            <span>حالة الطلب: {getRequestStatusLabel(alert.status)}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${myResponseBadge.className}`}
          >
            {myResponseBadge.icon}
            <span>
              استجابتي: {getDonorResponseStatusLabel(alert.myResponse)}
            </span>
          </span>
        </div>
      </div>

      {/* Cancellation Reason Banner */}
      {alert.status === 'CANCELLED' && (
        <div className="p-3.5 rounded-xl bg-app border border-border-subtle text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-ink">تم إلغاء هذا الطلب</span>
            {alert.cancelledAt && (
              <span className="text-ink-helper">
                بتاريخ {formatDateTime(alert.cancelledAt)}
              </span>
            )}
          </div>
          {alert.cancellationReason && (
            <p className="text-ink-muted leading-relaxed break-words [overflow-wrap:anywhere]">
              السبب: {alert.cancellationReason}
            </p>
          )}
        </div>
      )}

      {/* Official Organization Phone (ONLY when OPEN and ACCEPTED) */}
      {actionState.showOrgPhone && (
        <div className="p-3.5 rounded-xl bg-secondary-50 border border-secondary-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-secondary-800 font-semibold">
            <Phone className="w-4 h-4 text-secondary-700 shrink-0" />
            <span>هاتف المؤسسة الرسمي للتنسيق:</span>
          </div>
          <bdi
            dir="ltr"
            className="text-sm font-bold text-secondary-800 select-all"
          >
            {alert.organization.phone}
          </bdi>
        </div>
      )}

      {/* Phone Disclosed History Notice */}
      {actionState.showPhoneDisclosedNotice &&
        alert.phoneDisclosedAt &&
        (() => {
          const disclosedParts = buildPhoneDisclosedCardParts(
            alert.organization.name,
            alert.phoneDisclosedAt
          );
          return (
            <div className="p-3 rounded-xl bg-info-50 border border-info-200 text-info-700 text-xs font-semibold flex items-start gap-2 leading-relaxed break-words [overflow-wrap:anywhere]">
              <ShieldCheck className="w-4 h-4 text-info-500 shrink-0 mt-0.5" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {disclosedParts.beforeOrg}
                <bdi
                  dir="auto"
                  className="font-bold break-words [overflow-wrap:anywhere]"
                >
                  {disclosedParts.orgName}
                </bdi>
                {disclosedParts.afterOrg}
              </span>
            </div>
          );
        })()}

      {/* Expandable Details */}
      {isExpanded && (
        <div className="p-3.5 rounded-xl bg-app border border-border-subtle space-y-2 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>نمط التطابق:</span>
            <span className="font-semibold text-ink">
              {getCompatibilityModeLabel(alert.compatibilityMode)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>تاريخ التنبيه:</span>
            <span className="font-semibold text-ink">
              {formatDateTime(alert.sentAt)}
            </span>
          </div>
        </div>
      )}

      {/* Disabled Accept Reason (when local eligibility prevents acceptance) */}
      {actionState.acceptButtonLabel && actionState.acceptDisabledReason && (
        <p className="text-xs font-medium text-warning-800 bg-warning-50 border border-warning-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
          {actionState.acceptDisabledReason}
        </p>
      )}

      {/* Card Actions Footer */}
      <div className="pt-2 border-t border-border-divider flex flex-wrap items-center justify-between gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="md"
          aria-expanded={isExpanded}
          onClick={handleToggleDetails}
          icon={
            isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )
          }
          className="min-h-[44px] text-xs"
        >
          {isExpanded ? 'إخفاء التفاصيل' : 'تفاصيل الطلب'}
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {actionState.canDecline && (
            <Button
              type="button"
              variant="outline"
              size="md"
              isLoading={isDecliningThis}
              disabled={isBusy}
              onClick={() => onDecline(alert.alertId)}
              className="min-h-[44px] text-xs"
            >
              اعتذار
            </Button>
          )}

          {actionState.acceptButtonLabel && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isBusy || !actionState.canAccept}
              onClick={() => onOpenAccept(alert)}
              className="min-h-[44px] text-xs"
            >
              {actionState.acceptButtonLabel}
            </Button>
          )}

          {actionState.canWithdraw && (
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isBusy}
              onClick={() => onOpenWithdraw(alert)}
              className="min-h-[44px] border-danger-200 text-danger-700 hover:bg-danger-50 hover:text-danger-800 hover:border-danger-200 text-xs"
            >
              سحب الموافقة
            </Button>
          )}
        </div>
      </div>
    </article>
  );
};
