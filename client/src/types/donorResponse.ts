import type { BloodType } from './auth';
import type { RequestStatus } from './bloodRequest';

export interface RequestDonorResponsesSummary {
  alerted: number;
  accepted: number;
  declined: number;
  pending: number;
}

export interface AcceptedDonorResponseItem {
  responseId: string;
  bloodType: BloodType;
  distanceKm: number;
  respondedAt: string;
  phoneDisclosed: boolean;
  donationConfirmed: boolean;
}

export interface RequestDonorResponsesResponse {
  summary: RequestDonorResponsesSummary;
  accepted: AcceptedDonorResponseItem[];
}

export interface DiscloseDonorContactResponse {
  phone: string;
}

export interface ConfirmDonorDonationResponse {
  message: string;
  donationId: string;
  requestId: string;
  responseId: string;
  units: number;
  unitsConfirmed: number;
  unitsNeeded: number;
  requestStatus: RequestStatus;
}
