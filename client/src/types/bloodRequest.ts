import type { BloodType, OrganizationType } from './auth';

export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type CompatibilityMode = 'COMPATIBLE' | 'EXACT';

export type RequestStatus = 'OPEN' | 'FULFILLED' | 'CLOSED' | 'CANCELLED';

export type AlertDispatchStatus = 'SENT' | 'FAILED' | 'SKIPPED';

export interface AlertDispatchSummary {
  status: AlertDispatchStatus;
  donorsAlerted: number;
  donorsAlertedTotal: number;
  orgsAlerted?: number;
  orgsAlertedTotal?: number;
}

/**
 * مطابق للحدود المعرّفة في الخادم (server/src/schemas/bloodRequest.schemas.ts).
 * افتراض أولي للمنصة قابل للمراجعة وليس رقمًا طبيًا معتمدًا.
 */
export const REQUEST_UNITS_MIN = 1;
export const REQUEST_UNITS_MAX = 50;
export const CANCELLATION_REASON_MIN = 5;
export const CANCELLATION_REASON_MAX = 300;

export interface BloodRequestItem {
  id: string;
  bloodType: BloodType;
  unitsNeeded: number;
  unitsConfirmed: number;
  urgency: UrgencyLevel;
  compatibilityMode: CompatibilityMode;
  status: RequestStatus;
  currentRound: number;
  cancellationReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface CreateBloodRequestPayload {
  bloodType: BloodType;
  unitsNeeded: number;
  urgency: UrgencyLevel;
  compatibilityMode: CompatibilityMode;
}

export interface CancelBloodRequestPayload {
  reason: string;
}

export interface ListBloodRequestsResponse {
  bloodRequests: BloodRequestItem[];
  pagination?: AdminBloodRequestsPagination;
}

export interface BloodRequestMutationResponse {
  message: string;
  bloodRequest: BloodRequestItem;
  alerts?: AlertDispatchSummary;
}

export interface RetryBloodRequestAlertsResponse {
  message: string;
  alerts: AlertDispatchSummary;
}

export interface AdminBloodRequestItem extends BloodRequestItem {
  organization: {
    id: string;
    name: string;
    type: OrganizationType;
    wilayaCode: number;
  };
  counts: {
    donorsAlerted: number;
    donorsAccepted: number;
    donorsConfirmed: number;
    orgsAlerted: number;
    orgsOffered: number;
    orgsReserved: number;
    orgsConfirmed: number;
  };
}

export interface AdminBloodRequestsSummary {
  total: number;
  open: number;
  fulfilled: number;
  closed: number;
  cancelled: number;
}

export interface AdminBloodRequestsPagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface AdminBloodRequestsResponse {
  summary: AdminBloodRequestsSummary;
  bloodRequests: AdminBloodRequestItem[];
  pagination: AdminBloodRequestsPagination;
}
