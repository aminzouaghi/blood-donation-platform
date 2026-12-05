import type { OrganizationType } from '../../types/auth';
import type { DonorAlertItem } from '../../types/donorAlert';
import type { DonorProfile } from '../../types/auth';
import { formatDateTime, formatDays } from '../../lib/formatters';

/**
 * افتراض للمنصة (غير معتمد طبيًا): الحد الأدنى الافتراضي بالأيام بين تبرعين.
 * يظل الخادم هو المرجع الحاكم للتحقق من الفاصل الزمني لحظة القبول.
 */
export const DONOR_MIN_INTERVAL_DAYS = 90;

export const DONOR_ALERTS_BANNER_TEXT =
  'تظهر هنا طلبات التبرع المتطابقة مع فصيلتك وموقعك. لا تُرسل المنصة رسائل نصية ولا بريدًا ولا إشعارات هاتفية، فلن تعلم بالطلبات الجديدة إلا بفتح حسابك. لا يُلزمك قبولك بموعد.';

export const DONOR_ALERTS_EMPTY_TEXT =
  'لا توجد طلبات تبرع مطابقة لك حاليًا. لا تُرسل المنصة إشعارات خارجية، فعد إلى حسابك لاحقًا.';

export interface DonorIntervalStatus {
  isIntervalComplete: boolean;
  daysPassed: number;
  daysRemaining: number;
  progressPercentage: number;
}

export function computeDonorIntervalStatus(
  lastDonationDate: string | null,
  minIntervalDays: number = DONOR_MIN_INTERVAL_DAYS,
  nowMs: number = Date.now()
): DonorIntervalStatus {
  if (!lastDonationDate) {
    return {
      isIntervalComplete: true,
      daysPassed: 0,
      daysRemaining: 0,
      progressPercentage: 100,
    };
  }

  const lastDate = new Date(lastDonationDate);
  if (Number.isNaN(lastDate.getTime())) {
    return {
      isIntervalComplete: true,
      daysPassed: 0,
      daysRemaining: 0,
      progressPercentage: 100,
    };
  }

  const daysPassed = Math.max(
    0,
    Math.floor((nowMs - lastDate.getTime()) / (1000 * 60 * 60 * 24))
  );

  if (daysPassed >= minIntervalDays) {
    return {
      isIntervalComplete: true,
      daysPassed,
      daysRemaining: 0,
      progressPercentage: 100,
    };
  }

  const daysRemaining = minIntervalDays - daysPassed;
  const progressPercentage = Math.min(
    100,
    Math.max(0, Math.round((daysPassed / minIntervalDays) * 100))
  );

  return {
    isIntervalComplete: false,
    daysPassed,
    daysRemaining,
    progressPercentage,
  };
}

export interface DonorLocalAcceptEligibility {
  canAccept: boolean;
  disabledReason: string | null;
}

export function getDonorLocalAcceptEligibility(
  donor: Pick<DonorProfile, 'isAvailable' | 'lastDonationDate'>,
  nowMs: number = Date.now()
): DonorLocalAcceptEligibility {
  if (!donor.isAvailable) {
    return {
      canAccept: false,
      disabledReason: 'فعّل جاهزيتك للتبرع أولًا لتتمكن من قبول الطلب.',
    };
  }

  const interval = computeDonorIntervalStatus(
    donor.lastDonationDate,
    DONOR_MIN_INTERVAL_DAYS,
    nowMs
  );

  if (!interval.isIntervalComplete) {
    return {
      canAccept: false,
      disabledReason: `متبقٍ ${formatDays(interval.daysRemaining)} على اكتمال الفاصل الزمني (${formatDays(DONOR_MIN_INTERVAL_DAYS)}).`,
    };
  }

  return {
    canAccept: true,
    disabledReason: null,
  };
}

export interface DonorAlertActionState {
  canAccept: boolean;
  acceptButtonLabel: 'قبول المشاركة' | 'تغيير القرار والقبول' | null;
  acceptDisabledReason: string | null;
  canDecline: boolean;
  canWithdraw: boolean;
  showOrgPhone: boolean;
  showPhoneDisclosedNotice: boolean;
}

export function getDonorAlertActionState(
  alert: Pick<DonorAlertItem, 'status' | 'myResponse' | 'phoneDisclosedAt'>,
  donor: Pick<DonorProfile, 'isAvailable' | 'lastDonationDate'>,
  nowMs: number = Date.now()
): DonorAlertActionState {
  const showPhoneDisclosedNotice =
    alert.myResponse === 'ACCEPTED' && alert.phoneDisclosedAt !== null;

  if (alert.status !== 'OPEN') {
    return {
      canAccept: false,
      acceptButtonLabel: null,
      acceptDisabledReason: null,
      canDecline: false,
      canWithdraw: alert.myResponse === 'ACCEPTED',
      showOrgPhone: false,
      showPhoneDisclosedNotice,
    };
  }

  if (alert.myResponse === 'ACCEPTED') {
    return {
      canAccept: false,
      acceptButtonLabel: null,
      acceptDisabledReason: null,
      canDecline: false,
      canWithdraw: true,
      showOrgPhone: true,
      showPhoneDisclosedNotice,
    };
  }

  const eligibility = getDonorLocalAcceptEligibility(donor, nowMs);

  return {
    canAccept: eligibility.canAccept,
    acceptButtonLabel:
      alert.myResponse === 'DECLINED'
        ? 'تغيير القرار والقبول'
        : 'قبول المشاركة',
    acceptDisabledReason: eligibility.disabledReason,
    canDecline: alert.myResponse === 'PENDING',
    canWithdraw: false,
    showOrgPhone: false,
    showPhoneDisclosedNotice: false,
  };
}

export function countUnreadDonorAlerts(
  alerts: readonly Pick<DonorAlertItem, 'readAt'>[]
): number {
  return alerts.reduce((count, alert) => (alert.readAt === null ? count + 1 : count), 0);
}

export function formatUnreadCountLabel(unreadCount: number): string {
  return `${unreadCount} غير مقروء`;
}

export function getOrganizationTypeLabel(type: OrganizationType): string {
  return type === 'HOSPITAL' ? 'مستشفى' : 'مركز حقن الدم';
}

export interface OrgSentenceParts {
  beforeOrg: string;
  orgName: string;
  afterOrg: string;
}

export interface AcceptDialogCopy {
  title: string;
  body: string;
  bodyParts: OrgSentenceParts;
  confirmLabel: string;
  cancelLabel: string;
}

export function buildAcceptDialogCopy(orgName: string): AcceptDialogCopy {
  const beforeOrg =
    'قبولك استعداد للتبرع وليس موعدًا. سيتمكن طاقم ';
  const afterOrg =
    ' من الاطلاع على رقم هاتفك للتواصل معك، ولا يمكن استرجاع رقم اطُّلع عليه بعد سحب الموافقة.';
  return {
    title: 'تأكيد المشاركة',
    body: `${beforeOrg}${orgName}${afterOrg}`,
    bodyParts: { beforeOrg, orgName, afterOrg },
    confirmLabel: 'أوافق على مشاركة رقمي',
    cancelLabel: 'تراجع',
  };
}

export interface WithdrawDialogCopy {
  title: string;
  body: string;
  bodyParts: OrgSentenceParts;
  disclosedLine: string | null;
  confirmLabel: string;
  cancelLabel: string;
}

export function buildWithdrawDialogCopy(
  orgName: string,
  phoneDisclosedAt: string | null
): WithdrawDialogCopy {
  const beforeOrg = 'سيُمنع طاقم ';
  const afterOrg =
    ' من الاطلاع على رقمك من الآن. إن كانوا قد اطّلعوا عليه بالفعل فلا يمكن استرجاعه.';
  return {
    title: 'تأكيد سحب الموافقة',
    body: `${beforeOrg}${orgName}${afterOrg}`,
    bodyParts: { beforeOrg, orgName, afterOrg },
    disclosedLine: phoneDisclosedAt
      ? `اطّلعت المؤسسة على رقمك بتاريخ ${formatDateTime(phoneDisclosedAt)}.`
      : null,
    confirmLabel: 'سحب موافقتي',
    cancelLabel: 'تراجع',
  };
}

export function buildPhoneDisclosedCardParts(
  orgName: string,
  phoneDisclosedAt: string
): OrgSentenceParts {
  return {
    beforeOrg: 'اطّلعت مؤسسة ',
    orgName,
    afterOrg: ` على رقمك بتاريخ ${formatDateTime(phoneDisclosedAt)}.`,
  };
}

export function buildPhoneDisclosedCardLine(
  orgName: string,
  phoneDisclosedAt: string
): string {
  const parts = buildPhoneDisclosedCardParts(orgName, phoneDisclosedAt);
  return `${parts.beforeOrg}${parts.orgName}${parts.afterOrg}`;
}
