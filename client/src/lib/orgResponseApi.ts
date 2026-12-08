import type {
  ConfirmOrgOfferReceiptResponse,
  ReceiptDisposition,
  RequestOrgResponsesResponse,
  ReserveOrgOfferResponse,
} from '../types/orgResponse';
import { apiFetch } from './api';

export async function fetchRequestOrgResponses(
  requestId: string
): Promise<RequestOrgResponsesResponse> {
  return apiFetch<RequestOrgResponsesResponse>(
    `/blood-requests/${requestId}/org-responses`
  );
}

export async function reserveOrgOffer(
  requestId: string,
  responseId: string
): Promise<ReserveOrgOfferResponse> {
  return apiFetch<ReserveOrgOfferResponse>(
    `/blood-requests/${requestId}/org-responses/${responseId}/reserve`,
    {
      method: 'POST',
    }
  );
}

export async function confirmOrgOfferReceipt(
  requestId: string,
  responseId: string,
  disposition: ReceiptDisposition = 'DIRECT_USE'
): Promise<ConfirmOrgOfferReceiptResponse> {
  return apiFetch<ConfirmOrgOfferReceiptResponse>(
    `/blood-requests/${requestId}/org-responses/${responseId}/confirm`,
    {
      method: 'POST',
      body: JSON.stringify({ disposition }),
    }
  );
}
