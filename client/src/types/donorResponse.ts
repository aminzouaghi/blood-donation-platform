import type { BloodType } from './auth';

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
}

export interface RequestDonorResponsesResponse {
  summary: RequestDonorResponsesSummary;
  accepted: AcceptedDonorResponseItem[];
}

export interface DiscloseDonorContactResponse {
  phone: string;
}
