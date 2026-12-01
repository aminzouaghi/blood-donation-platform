import { BloodType, CompatibilityMode } from '@prisma/client';

/**
 * INTERNAL SERVER-ONLY MATCHING TYPES.
 *
 * SECURITY & PRIVACY INVARIANT:
 * Results conforming to these types are strictly internal to server services
 * (Step 6 matching, Step 7 alert dispatch, Step 8 escalation scheduler).
 * They MUST NEVER be returned directly in any HTTP response, nor logged with
 * donor identifying details, until explicit donor consent in Step 7.
 */

export interface MatchedOrganizationStockItem {
  bloodType: BloodType;
  unitsAvailable: number;
  updatedAt: Date;
  isStale: boolean;
  isExactMatch: boolean;
}

export interface MatchedOrganization {
  organizationId: string;
  name: string;
  wilayaCode: number;
  distanceKm: number;
  stock: MatchedOrganizationStockItem[];
}

export interface MatchedDonor {
  userId: string;
  bloodType: BloodType;
  distanceKm: number;
  isExactMatch: boolean;
}

export interface MatchingResult {
  requestId: string;
  round: number;
  /**
   * Effective search radius in kilometers for radial rounds (Rounds 1 and 2).
   * `null` is reserved for non-radial rounds (Round 3: wilaya & neighbors;
   * Round 4: nationwide) planned for Step 8 escalation.
   */
  radiusKm: number | null;
  organizations: MatchedOrganization[];
  donors: MatchedDonor[];
}

export interface MatchingRequestContext {
  requestId: string;
  requestingOrganizationId: string;
  originLat: number;
  originLng: number;
  originWilayaCode: number;
  bloodType: BloodType;
  compatibilityMode: CompatibilityMode;
  currentRound: number;
  currentRadiusKm: number;
}

export interface MatchingQueryOptions {
  round?: number;
  radiusKm?: number;
}
