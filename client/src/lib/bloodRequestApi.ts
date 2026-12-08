import type {
  AdminBloodRequestsResponse,
  BloodRequestMutationResponse,
  CancelBloodRequestPayload,
  CreateBloodRequestPayload,
  ListBloodRequestsResponse,
  RequestStatus,
  RetryBloodRequestAlertsResponse,
} from '../types/bloodRequest';
import { apiFetch } from './api';

export async function createBloodRequest(
  payload: CreateBloodRequestPayload
): Promise<BloodRequestMutationResponse> {
  return apiFetch<BloodRequestMutationResponse>('/blood-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchBloodRequests(
  params: FetchAdminBloodRequestsParams = {}
): Promise<ListBloodRequestsResponse> {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  if (params.excludeCancelled) search.set('excludeCancelled', 'true');
  if (typeof params.days === 'number') search.set('days', String(params.days));
  if (typeof params.page === 'number') search.set('page', String(params.page));
  if (typeof params.limit === 'number') search.set('limit', String(params.limit));

  const query = search.toString();
  return apiFetch<ListBloodRequestsResponse>(
    `/blood-requests${query ? `?${query}` : ''}`
  );
}

export async function cancelBloodRequest(
  requestId: string,
  payload: CancelBloodRequestPayload
): Promise<BloodRequestMutationResponse> {
  return apiFetch<BloodRequestMutationResponse>(
    `/blood-requests/${requestId}/cancel`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function closeBloodRequest(
  requestId: string
): Promise<BloodRequestMutationResponse> {
  return apiFetch<BloodRequestMutationResponse>(
    `/blood-requests/${requestId}/close`,
    {
      method: 'PATCH',
    }
  );
}

export async function retryRequestAlerts(
  requestId: string
): Promise<RetryBloodRequestAlertsResponse> {
  return apiFetch<RetryBloodRequestAlertsResponse>(
    `/blood-requests/${requestId}/alerts/dispatch`,
    {
      method: 'POST',
    }
  );
}

export interface FetchAdminBloodRequestsParams {
  status?: RequestStatus;
  excludeCancelled?: boolean;
  days?: number;
  page?: number;
  limit?: number;
}

export async function fetchAdminBloodRequests(
  params: FetchAdminBloodRequestsParams = {}
): Promise<AdminBloodRequestsResponse> {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  if (params.excludeCancelled) search.set('excludeCancelled', 'true');
  if (typeof params.days === 'number') search.set('days', String(params.days));
  if (typeof params.page === 'number') search.set('page', String(params.page));
  if (typeof params.limit === 'number') search.set('limit', String(params.limit));

  const query = search.toString();
  return apiFetch<AdminBloodRequestsResponse>(
    `/admin/blood-requests${query ? `?${query}` : ''}`
  );
}
