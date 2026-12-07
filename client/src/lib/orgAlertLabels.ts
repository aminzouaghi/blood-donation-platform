import type { OrgAlertResponseStatus } from '../types/orgAlert';

export const ORG_RESPONSE_STATUS_LABELS: Record<OrgAlertResponseStatus, string> = {
  PENDING: 'بانتظار رد المؤسسة',
  OFFERED: 'عرض مرسل',
  RESERVED: 'محجوز (60 دقيقة)',
  CONFIRMED: 'مؤكد الاستلام',
  REJECTED: 'تم الاعتذار',
  CANCELLED: 'ملغى',
  EXPIRED: 'منتهي الصلاحية',
};

export function getOrgResponseStatusLabel(status: OrgAlertResponseStatus): string {
  return ORG_RESPONSE_STATUS_LABELS[status] ?? status;
}
