import type {
  ListDonorAlertsResponse,
  MarkDonorAlertReadResponse,
  RespondToDonorAlertPayload,
  RespondToDonorAlertResponse,
} from '../types/donorAlert';
import { apiFetch } from './api';

export async function fetchDonorAlerts(): Promise<ListDonorAlertsResponse> {
  return apiFetch<ListDonorAlertsResponse>('/donor/alerts');
}

export async function markDonorAlertRead(
  alertId: string
): Promise<MarkDonorAlertReadResponse> {
  return apiFetch<MarkDonorAlertReadResponse>(`/donor/alerts/${alertId}/read`, {
    method: 'POST',
  });
}

export async function respondToDonorAlert(
  alertId: string,
  payload: RespondToDonorAlertPayload
): Promise<RespondToDonorAlertResponse> {
  return apiFetch<RespondToDonorAlertResponse>(
    `/donor/alerts/${alertId}/respond`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}
