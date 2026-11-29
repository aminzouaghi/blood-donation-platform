import type { BloodType } from '../types/auth';
import type {
  GetOrganizationStockResponse,
  UpdateStockPayload,
  UpdateStockResponse,
} from '../types/stock';
import { apiFetch } from './api';

export async function fetchStock(
  organizationId: string
): Promise<GetOrganizationStockResponse> {
  return apiFetch<GetOrganizationStockResponse>(
    `/organizations/${organizationId}/stock`
  );
}

export async function updateStock(
  organizationId: string,
  bloodType: BloodType,
  payload: UpdateStockPayload
): Promise<UpdateStockResponse> {
  return apiFetch<UpdateStockResponse>(
    `/organizations/${organizationId}/stock/${bloodType}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}
