import type { BloodType, OrganizationType } from './auth';
import type { RequestStatus } from './bloodRequest';
import type { OrgResponseStatus } from './orgAlert';

export interface RequestOrgResponsesSummary {
  alerted: number;
  offered: number;
  reserved: number;
  confirmed: number;
  rejected: number;
  cancelled: number;
  expired: number;
  pending: number;
  unitsReservedActive: number;
}

export interface OrgResponseListItem {
  responseId: string;
  organizationName: string;
  organizationType: OrganizationType;
  wilayaCode: number;
  phone: string;
  distanceKm: number;
  bloodType: BloodType;
  unitsOffered: number;
  status: OrgResponseStatus;
  isExpired: boolean;
  reservedAt: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  updatedAt: string;
}

export interface RequestOrgResponsesResponse {
  summary: RequestOrgResponsesSummary;
  responses: OrgResponseListItem[];
}

export interface ReserveOrgOfferResponse {
  message: string;
  response: OrgResponseListItem;
}

export type ReceiptDisposition = 'DIRECT_USE' | 'ADD_TO_STOCK';

export interface ConfirmOrgOfferReceiptResponse {
  message: string;
  response: OrgResponseListItem;
  unitsConfirmed: number;
  unitsNeeded: number;
  requestStatus: RequestStatus;
  disposition?: ReceiptDisposition;
}
