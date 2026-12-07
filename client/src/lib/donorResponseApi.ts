import type {
  ConfirmDonorDonationResponse,
  DiscloseDonorContactResponse,
  RequestDonorResponsesResponse,
} from '../types/donorResponse';
import { apiFetch } from './api';

export async function fetchRequestDonorResponses(
  requestId: string
): Promise<RequestDonorResponsesResponse> {
  return apiFetch<RequestDonorResponsesResponse>(
    `/blood-requests/${requestId}/donor-responses`
  );
}

export async function discloseDonorContact(
  requestId: string,
  responseId: string
): Promise<DiscloseDonorContactResponse> {
  return apiFetch<DiscloseDonorContactResponse>(
    `/blood-requests/${requestId}/donor-responses/${responseId}/contact`,
    {
      method: 'POST',
    }
  );
}

export async function confirmDonorDonation(
  requestId: string,
  responseId: string,
  units: number = 1
): Promise<ConfirmDonorDonationResponse> {
  return apiFetch<ConfirmDonorDonationResponse>(
    `/blood-requests/${requestId}/donor-responses/${responseId}/confirm-donation`,
    {
      method: 'POST',
      body: JSON.stringify({ units }),
    }
  );
}
