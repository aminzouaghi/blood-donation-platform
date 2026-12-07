import type {
  ListOrgAlertsResponse,
  MarkOrgAlertReadResponse,
  RespondToOrgAlertPayload,
  RespondToOrgAlertResponse,
} from '../types/orgAlert';
import { apiFetch } from './api';

export async function fetchOrgAlerts(): Promise<ListOrgAlertsResponse> {
  return apiFetch<ListOrgAlertsResponse>('/org-alerts');
}

export async function markOrgAlertRead(
  alertId: string
): Promise<MarkOrgAlertReadResponse> {
  return apiFetch<MarkOrgAlertReadResponse>(`/org-alerts/${alertId}/read`, {
    method: 'POST',
  });
}

export async function respondToOrgAlert(
  alertId: string,
  payload: RespondToOrgAlertPayload
): Promise<RespondToOrgAlertResponse> {
  return apiFetch<RespondToOrgAlertResponse>(`/org-alerts/${alertId}/respond`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
