import type { BloodType, OrganizationType } from './auth';
import type {
  CompatibilityMode,
  RequestStatus,
  UrgencyLevel,
} from './bloodRequest';

export type DonorResponseStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type DonorAlertDecision = 'ACCEPTED' | 'DECLINED';

export interface DonorAlertOrganization {
  name: string;
  type: OrganizationType;
  wilayaCode: number;
  phone: string;
}

export interface DonorAlertItem {
  alertId: string;
  requestId: string;
  bloodType: BloodType;
  urgency: UrgencyLevel;
  compatibilityMode: CompatibilityMode;
  unitsNeeded: number;
  unitsConfirmed: number;
  status: RequestStatus;
  cancellationReason: string | null;
  cancelledAt: string | null;
  organization: DonorAlertOrganization;
  distanceKm: number;
  myResponse: DonorResponseStatus;
  phoneDisclosedAt: string | null;
  readAt: string | null;
  sentAt: string;
}

export interface ListDonorAlertsResponse {
  alerts: DonorAlertItem[];
}

export interface MarkDonorAlertReadResponse {
  message: string;
  alert: {
    alertId: string;
    readAt: string;
  };
}

export interface RespondToDonorAlertPayload {
  status: DonorAlertDecision;
}

export interface RespondToDonorAlertResponse {
  message: string;
  response: {
    alertId: string;
    requestId: string;
    status: DonorResponseStatus;
    respondedAt: string;
    phoneDisclosedAt: string | null;
  };
}
