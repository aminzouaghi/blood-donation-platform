import type {
  CompatibilityMode,
  RequestStatus,
  UrgencyLevel,
} from '../types/bloodRequest';

export const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  CRITICAL: 'حرج',
  HIGH: 'عاجل',
  MEDIUM: 'متوسط',
  LOW: 'منخفض',
};

export const URGENCY_OPTIONS: readonly { value: UrgencyLevel; label: string }[] = [
  { value: 'CRITICAL', label: URGENCY_LABELS.CRITICAL },
  { value: 'HIGH', label: URGENCY_LABELS.HIGH },
  { value: 'MEDIUM', label: URGENCY_LABELS.MEDIUM },
  { value: 'LOW', label: URGENCY_LABELS.LOW },
] as const;

export const COMPATIBILITY_MODE_INFO: Record<
  CompatibilityMode,
  { label: string; description: string }
> = {
  COMPATIBLE: {
    label: 'يقبل الفصائل المتوافقة',
    description:
      'يعني أن الطلب يقبل وحدات من الفصيلة نفسها أو من الفصائل المتوافقة معها.',
  },
  EXACT: {
    label: 'الفصيلة نفسها فقط',
    description: 'يعني أن الطلب يقتصر على الفصيلة المحددة نفسها دون بدائل.',
  },
};

export const COMPATIBILITY_MODE_OPTIONS: readonly {
  value: CompatibilityMode;
  label: string;
  description: string;
}[] = [
  {
    value: 'COMPATIBLE',
    label: COMPATIBILITY_MODE_INFO.COMPATIBLE.label,
    description: COMPATIBILITY_MODE_INFO.COMPATIBLE.description,
  },
  {
    value: 'EXACT',
    label: COMPATIBILITY_MODE_INFO.EXACT.label,
    description: COMPATIBILITY_MODE_INFO.EXACT.description,
  },
] as const;

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  OPEN: 'مفتوح',
  CANCELLED: 'ملغى',
  FULFILLED: 'مكتمل',
  CLOSED: 'مغلق',
};

export function getUrgencyLabel(urgency: UrgencyLevel): string {
  return URGENCY_LABELS[urgency] ?? urgency;
}

export function getCompatibilityModeLabel(mode: CompatibilityMode): string {
  return COMPATIBILITY_MODE_INFO[mode]?.label ?? mode;
}

export function getCompatibilityModeDescription(mode: CompatibilityMode): string {
  return COMPATIBILITY_MODE_INFO[mode]?.description ?? '';
}

export function getRequestStatusLabel(status: RequestStatus): string {
  return REQUEST_STATUS_LABELS[status] ?? status;
}
