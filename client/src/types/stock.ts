import type { BloodType, OrganizationType } from './auth';

export const BLOOD_TYPE_ORDER: readonly BloodType[] = [
  'A_POS',
  'A_NEG',
  'B_POS',
  'B_NEG',
  'AB_POS',
  'AB_NEG',
  'O_POS',
  'O_NEG',
] as const;

export interface StockItem {
  id: string | null;
  organizationId: string;
  bloodType: BloodType;
  unitsAvailable: number;
  lastUpdatedByUserId: string | null;
  lastUpdatedByEmail: string | null;
  updatedAt: string | null;
}

export interface StockThresholds {
  critical: number;
  low: number;
}

export interface StockOrganizationSummary {
  id: string;
  name: string;
  type: OrganizationType;
  isVerified: boolean;
  suspendedAt: string | null;
  archivedAt: string | null;
}

export interface GetOrganizationStockResponse {
  organization: StockOrganizationSummary;
  thresholds: StockThresholds;
  staleDays: number;
  stock: StockItem[];
}

export type StockUpdateMode = 'delta' | 'set';

export type UpdateStockPayload =
  | {
      mode: 'delta';
      value: number;
      reason?: string;
    }
  | {
      mode: 'set';
      value: number;
      reason: string;
    };

export interface UpdateStockResponse {
  message: string;
  stockItem: StockItem;
}
