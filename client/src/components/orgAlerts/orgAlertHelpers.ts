import type { BloodType } from '../../types/auth';
import type { OrgAlertItem, OrgAlertResponseStatus } from '../../types/orgAlert';
import { REQUEST_UNITS_MAX } from '../../types/bloodRequest';

export const ORG_ALERTS_BANNER_TEXT =
  'تُعرض هنا طلبات الدم المتطابقة مع مخزون مؤسستك داخل المنصة فقط، ولا تُرسل رسائل نصية ولا بريد. لا يُخصم المخزون عند تقديم العرض أو حجزه المؤقت (60 دقيقة).';

export const ORG_ALERTS_EMPTY_TEXT =
  'لا توجد تنبيهات واردة من مؤسسات صحية أخرى حاليًا.';

export const ORG_ALERTS_SUSPENDED_NOTE =
  'لا يمكن تقديم أو تعديل العروض أثناء تعليق التوثيق.';

export interface OrgAlertActionState {
  canOffer: boolean;
  offerButtonLabel: string | null;
  offerDisabledReason: string | null;
  canReject: boolean;
  rejectButtonLabel: string | null;
}

export function countUnreadOrgAlerts(
  alerts: readonly Pick<OrgAlertItem, 'readAt'>[]
): number {
  return alerts.reduce((count, alert) => (alert.readAt === null ? count + 1 : count), 0);
}

export function getOrgAlertRemainingNeeded(
  alert: Pick<OrgAlertItem, 'unitsNeeded' | 'unitsConfirmed'>
): number {
  return Math.max(0, alert.unitsNeeded - alert.unitsConfirmed);
}

export function getOfferMaxUnits(
  alert: Pick<OrgAlertItem, 'unitsNeeded' | 'unitsConfirmed' | 'compatibleStock'>,
  bloodType: BloodType | null
): number {
  if (!bloodType) return 0;
  const remainingNeeded = getOrgAlertRemainingNeeded(alert);
  const stockItem = alert.compatibleStock.find((s) => s.bloodType === bloodType);
  if (!stockItem) return 0;
  return Math.max(0, Math.min(REQUEST_UNITS_MAX, remainingNeeded, stockItem.netAvailable));
}

const LOCKED_RESPONSE_STATUSES: ReadonlySet<OrgAlertResponseStatus> = new Set([
  'RESERVED',
  'CONFIRMED',
  'CANCELLED',
  'EXPIRED',
]);

export function getOrgAlertActionState(
  alert: Pick<
    OrgAlertItem,
    'status' | 'unitsNeeded' | 'unitsConfirmed' | 'compatibleStock' | 'myResponse'
  >,
  isSuspended: boolean = false
): OrgAlertActionState {
  if (alert.status !== 'OPEN') {
    return {
      canOffer: false,
      offerButtonLabel: null,
      offerDisabledReason: null,
      canReject: false,
      rejectButtonLabel: null,
    };
  }

  if (isSuspended) {
    return {
      canOffer: false,
      offerButtonLabel: null,
      offerDisabledReason: ORG_ALERTS_SUSPENDED_NOTE,
      canReject: false,
      rejectButtonLabel: null,
    };
  }

  const responseStatus = alert.myResponse.status;
  if (LOCKED_RESPONSE_STATUSES.has(responseStatus)) {
    return {
      canOffer: false,
      offerButtonLabel: null,
      offerDisabledReason:
        responseStatus === 'RESERVED'
          ? 'العرض محجوز حاليًا من المؤسسة الطالبة لمدة 60 دقيقة ولا يمكن تعديله.'
          : null,
      canReject: false,
      rejectButtonLabel: null,
    };
  }

  const remainingNeeded = getOrgAlertRemainingNeeded(alert);
  const hasStock = alert.compatibleStock.some((s) => s.netAvailable > 0);

  let offerDisabledReason: string | null = null;
  if (remainingNeeded <= 0) {
    offerDisabledReason = 'اكتملت الوحدات المطلوبة لهذا الطلب بالفعل.';
  } else if (!hasStock) {
    offerDisabledReason = 'لا يوجد رصيد صافٍ متاح من الفصائل المتوافقة حاليًا.';
  }

  const offerButtonLabel =
    responseStatus === 'OFFERED'
      ? 'تعديل العرض'
      : responseStatus === 'REJECTED'
      ? 'تغيير القرار وتقديم عرض'
      : 'تقديم عرض وحدات';

  const canReject = responseStatus === 'PENDING' || responseStatus === 'OFFERED';
  const rejectButtonLabel =
    responseStatus === 'OFFERED' ? 'سحب العرض والاعتذار' : 'اعتذار';

  return {
    canOffer: offerDisabledReason === null,
    offerButtonLabel,
    offerDisabledReason,
    canReject,
    rejectButtonLabel,
  };
}
