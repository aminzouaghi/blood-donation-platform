import type { DonorResponseStatus } from '../types/donorAlert';

export const DONOR_RESPONSE_STATUS_LABELS: Record<DonorResponseStatus, string> = {
  PENDING: 'بانتظار ردك',
  ACCEPTED: 'وافقت',
  DECLINED: 'اعتذرت',
};

export const ALERT_READ_STATUS_LABELS = {
  READ: 'مقروء',
  UNREAD: 'غير مقروء',
} as const;

export function getDonorResponseStatusLabel(status: DonorResponseStatus): string {
  return DONOR_RESPONSE_STATUS_LABELS[status] ?? status;
}

export function getAlertReadStatusLabel(readAt: string | null): string {
  return readAt ? ALERT_READ_STATUS_LABELS.READ : ALERT_READ_STATUS_LABELS.UNREAD;
}

export interface DistanceKmParts {
  prefix: string;
  value: string | null;
  unit: string;
}

/**
 * تفكيك المسافة الصحيحة بالكيلومتر لعرض الرقم اللاتيني داخل `<bdi dir="ltr">` في واجهة RTL.
 */
export function getDistanceKmParts(distanceKm: number): DistanceKmParts {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm < 0) {
    return { prefix: 'غير محددة', value: null, unit: '' };
  }
  const rounded = Math.round(distanceKm);
  if (rounded === 0) {
    return { prefix: 'أقل من', value: '1', unit: 'كم' };
  }
  return { prefix: 'نحو', value: String(rounded), unit: 'كم' };
}

/**
 * تنسيق نصي للمسافة الصحيحة بالكيلومتر باللغة العربية الفصحى وأرقام لاتينية.
 */
export function formatDistanceKm(distanceKm: number): string {
  const parts = getDistanceKmParts(distanceKm);
  if (parts.value === null) {
    return parts.prefix;
  }
  return `${parts.prefix} ${parts.value} ${parts.unit}`;
}
