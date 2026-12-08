import type { AlertDispatchSummary } from '../../types/bloodRequest';
import {
  formatAlertedDonorsTarget,
  formatAlertedOrgsTarget,
  formatDonorsCount,
  formatOrgsCount,
} from '../../lib/formatters';

export const BLOOD_REQUEST_PANEL_GUIDE_ITEMS: readonly {
  title: string;
  description: string;
}[] = [
  {
    title: 'آلية وصول التنبيهات:',
    description:
      'تظهر الطلبات داخل حسابات المتبرعين والمؤسسات المتطابقة، مع إرسال إشعار بالبريد الإلكتروني للمتبرعين المؤهلين والمفعّلين للتنبيهات (بدون رسائل SMS).',
  },
  {
    title: 'التصعيد والحجز المؤقت:',
    description:
      'يتوسع نطاق التنبيه تلقائياً عبر 4 جولات (حتى 4 مؤسسات/ولايات ثم وطنياً للمؤسسات)، وتنتهي صلاحية الحجز المؤقت بعد 60 دقيقة دون خصم فعلي إلا عند تأكيد الاستلام.',
  },
  {
    title: 'إرشاد تشغيلي:',
    description:
      'تمثل المنصة أداة تنسيق مساعدة ولا تُغني عن مسارات الطوارئ المعتمدة في الحالات الحرجة.',
  },
];

export const BLOOD_REQUEST_PANEL_NOTICE = BLOOD_REQUEST_PANEL_GUIDE_ITEMS.map(
  (item) => `${item.title} ${item.description}`
).join(' ');

export const SUSPENDED_RESPONSES_NOTICE =
  'لا يمكن الاطلاع على استجابات المتبرعين أو عروض المؤسسات أثناء تعليق التوثيق.';

export const DONOR_CONTACT_CONFIRM_TEXT =
  'سيُسجَّل اطلاعك على هذا الرقم باسمك في سجل المنصة. استعمله للتنسيق مع المتبرع حول التبرع فقط.';

export interface CreationAlertFeedback {
  variant: 'success' | 'warning';
  message: string;
  showRetry: boolean;
}

export function formatBloodRequestCreationFeedback(
  alerts?: AlertDispatchSummary
): CreationAlertFeedback {
  if (!alerts) {
    return {
      variant: 'success',
      message: 'تم تسجيل طلب الدم في سجل المؤسسة.',
      showRetry: false,
    };
  }

  const donorsTotal = alerts.donorsAlertedTotal;
  const orgsTotal = alerts.orgsAlertedTotal ?? 0;

  if (alerts.status === 'SENT') {
    if (donorsTotal > 0 && orgsTotal > 0) {
      return {
        variant: 'success',
        message: `سُجّل الطلب وظهر ${formatAlertedDonorsTarget(donorsTotal)} و${formatAlertedOrgsTarget(orgsTotal)}.`,
        showRetry: false,
      };
    }
    if (donorsTotal > 0) {
      return {
        variant: 'success',
        message: `سُجّل الطلب وظهر ${formatAlertedDonorsTarget(donorsTotal)}.`,
        showRetry: false,
      };
    }
    if (orgsTotal > 0) {
      return {
        variant: 'success',
        message: `سُجّل الطلب وظهر ${formatAlertedOrgsTarget(orgsTotal)} داخل المنصة.`,
        showRetry: false,
      };
    }
    return {
      variant: 'success',
      message: 'سُجّل الطلب، ولا توجد مؤسسات أو متبرعون مؤهلون ضمن النطاق حاليًا.',
      showRetry: false,
    };
  }

  if (alerts.status === 'FAILED') {
    return {
      variant: 'warning',
      message: 'سُجّل الطلب لكن تعذر إرسال التنبيهات. أعد المحاولة.',
      showRetry: true,
    };
  }

  return {
    variant: 'warning',
    message:
      'سُجّل الطلب ولم تُرسل تنبيهات لأن حالة الطلب أو المؤسسة لا تسمح بذلك.',
    showRetry: false,
  };
}

export interface RetryAlertFeedback {
  variant: 'success' | 'warning';
  message: string;
}

export function formatRetryAlertsFeedback(
  alerts: AlertDispatchSummary
): RetryAlertFeedback {
  if (alerts.status === 'FAILED') {
    return {
      variant: 'warning',
      message: 'تعذر إرسال التنبيهات حاليًا، يرجى إعادة المحاولة.',
    };
  }

  if (alerts.status === 'SKIPPED') {
    return {
      variant: 'warning',
      message:
        'لم تُرسل تنبيهات لأن حالة الطلب أو المؤسسة لا تسمح بذلك.',
    };
  }

  const donorsNew = alerts.donorsAlerted;
  const donorsTotal = alerts.donorsAlertedTotal;
  const orgsNew = alerts.orgsAlerted ?? 0;
  const orgsTotal = alerts.orgsAlertedTotal ?? 0;

  if (donorsNew > 0 && orgsNew > 0) {
    return {
      variant: 'success',
      message: `تم تنبيه ${formatDonorsCount(donorsNew)} و${formatOrgsCount(orgsNew)} جدد داخل حساباتهم (الإجمالي: ${formatDonorsCount(donorsTotal)} و${formatOrgsCount(orgsTotal)}).`,
    };
  }

  if (donorsNew > 0) {
    return {
      variant: 'success',
      message: `تم تنبيه ${formatDonorsCount(donorsNew)} جديدًا داخل حساباتهم (الإجمالي: ${formatDonorsCount(donorsTotal)}).`,
    };
  }

  if (orgsNew > 0) {
    return {
      variant: 'success',
      message: `تم تنبيه ${formatOrgsCount(orgsNew)} جديدة داخل المنصة (الإجمالي: ${formatOrgsCount(orgsTotal)}).`,
    };
  }

  return {
    variant: 'success',
    message: 'لا يوجد متبرعون أو مؤسسات جديدة لإرسال التنبيه إليهم في الجولة الحالية.',
  };
}
