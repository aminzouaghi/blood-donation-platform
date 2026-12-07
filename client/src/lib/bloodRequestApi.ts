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
  status?: RequestStatus
): Promise<ListBloodRequestsResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<ListBloodRequestsResponse>(`/blood-requests${query}`);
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

export async function fetchAdminBloodRequests(
  status?: RequestStatus
): Promise<AdminBloodRequestsResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<AdminBloodRequestsResponse>(`/admin/blood-requests${query}`);
}
