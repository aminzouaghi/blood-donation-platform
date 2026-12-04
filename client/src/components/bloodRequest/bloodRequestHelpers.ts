import type { AlertDispatchSummary } from '../../types/bloodRequest';
import {
  formatAlertedDonorsTarget,
  formatDonorsCount,
} from '../../lib/formatters';

export const BLOOD_REQUEST_PANEL_NOTICE =
  'يظهر الطلب للمتبرعين المتطابقين داخل حساباتهم في المنصة فقط، ولا تُرسل رسائل نصية ولا بريد ولا إشعارات هاتفية، فمن لم يفتح حسابه لن يعلم بالطلب. لا تُنبَّه المؤسسات الأخرى بعد، ولا يتوسع النطاق تلقائيًا. لا تعتمد على المنصة وحدها في حالة طارئة.';

export const SUSPENDED_RESPONSES_NOTICE =
  'لا يمكن الاطلاع على استجابات المتبرعين أثناء تعليق التوثيق.';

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

  if (alerts.status === 'SENT') {
    if (alerts.donorsAlertedTotal > 0) {
      return {
        variant: 'success',
        message: `سُجّل الطلب وظهر ${formatAlertedDonorsTarget(alerts.donorsAlertedTotal)}.`,
        showRetry: false,
      };
    }
    return {
      variant: 'success',
      message: 'سُجّل الطلب، ولا يوجد متبرعون مؤهلون ضمن النطاق حاليًا.',
      showRetry: false,
    };
  }

  if (alerts.status === 'FAILED') {
    return {
      variant: 'warning',
      message: 'سُجّل الطلب لكن تعذر تنبيه المتبرعين. أعد المحاولة.',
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

  if (alerts.donorsAlerted > 0) {
    return {
      variant: 'success',
      message: `تم تنبيه ${formatDonorsCount(alerts.donorsAlerted)} جديدًا داخل حساباتهم (الإجمالي: ${formatDonorsCount(alerts.donorsAlertedTotal)}).`,
    };
  }

  return {
    variant: 'success',
    message: 'لا يوجد متبرعون جدد لإرسال التنبيه إليهم في الجولة الحالية.',
  };
}
