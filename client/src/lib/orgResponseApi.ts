import type {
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
