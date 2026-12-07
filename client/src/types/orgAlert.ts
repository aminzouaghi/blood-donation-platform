import type { BloodType, OrganizationType } from './auth';
import type {
  CompatibilityMode,
  RequestStatus,
  UrgencyLevel,
} from './bloodRequest';

export type OrgResponseStatus =
  | 'OFFERED'
  | 'RESERVED'
  | 'CONFIRMED'
  | 'EXPIRED'
  | 'REJECTED'
  | 'CANCELLED';

export type OrgAlertResponseStatus = 'PENDING' | OrgResponseStatus;

export interface OrgAlertRequestingOrg {
  name: string;
  type: OrganizationType;
  wilayaCode: number;
  phone: string;
}

export interface OrgAlertCompatibleStockItem {
  bloodType: BloodType;
  unitsAvailable: number;
  netAvailable: number;
  isExactMatch: boolean;
}

export interface OrgAlertMyResponse {
  status: OrgAlertResponseStatus;
  bloodType: BloodType | null;
  unitsOffered: number | null;
  reservedAt: string | null;
  expiresAt: string | null;
  updatedAt: string | null;
}

export interface OrgAlertItem {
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
  requestingOrganization: OrgAlertRequestingOrg;
  distanceKm: number;
  compatibleStock: OrgAlertCompatibleStockItem[];
  myResponse: OrgAlertMyResponse;
  readAt: string | null;
  sentAt: string;
}

export interface ListOrgAlertsResponse {
  alerts: OrgAlertItem[];
}

export interface MarkOrgAlertReadResponse {
  message: string;
  alert: {
    alertId: string;
    readAt: string;
  };
}

export type RespondToOrgAlertPayload =
  | {
      action: 'OFFER';
      bloodType: BloodType;
      unitsOffered: number;
    }
  | {
      action: 'REJECT';
    };

export interface RespondToOrgAlertResponse {
  message: string;
  response: {
    alertId: string;
    requestId: string;
    status: OrgResponseStatus;
    bloodType: BloodType | null;
    unitsOffered: number | null;
    reservedAt: string | null;
    expiresAt: string | null;
    updatedAt: string;
  };
}
