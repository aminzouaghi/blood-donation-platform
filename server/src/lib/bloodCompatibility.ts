import { BloodType, CompatibilityMode } from '@prisma/client';

/**
 * Red Blood Cell (RBC) ABO/Rh compatibility matrix: recipient -> acceptable donor blood types.
 *
 * PLATFORM ASSUMPTION ONLY (NOT A CERTIFIED MEDICAL REFERENCE):
 * This mapping is an initial coordination assumption that MUST be reviewed and
 * approved by an authorized health authority / CTS before clinical reliance.
 */
export const RBC_COMPATIBILITY_MAP: Readonly<Record<BloodType, readonly BloodType[]>> = {
  [BloodType.O_NEG]: [BloodType.O_NEG],
  [BloodType.O_POS]: [BloodType.O_POS, BloodType.O_NEG],
  [BloodType.A_NEG]: [BloodType.A_NEG, BloodType.O_NEG],
  [BloodType.A_POS]: [BloodType.A_POS, BloodType.A_NEG, BloodType.O_POS, BloodType.O_NEG],
  [BloodType.B_NEG]: [BloodType.B_NEG, BloodType.O_NEG],
  [BloodType.B_POS]: [BloodType.B_POS, BloodType.B_NEG, BloodType.O_POS, BloodType.O_NEG],
  [BloodType.AB_NEG]: [BloodType.AB_NEG, BloodType.A_NEG, BloodType.B_NEG, BloodType.O_NEG],
  [BloodType.AB_POS]: [
    BloodType.AB_POS,
    BloodType.AB_NEG,
    BloodType.A_POS,
    BloodType.A_NEG,
    BloodType.B_POS,
    BloodType.B_NEG,
    BloodType.O_POS,
    BloodType.O_NEG,
  ],
};

/**
 * Return the list of acceptable donor/stock blood types for a requested blood type and mode.
 */
export function getCompatibleDonorBloodTypes(
  requestedBloodType: BloodType,
  mode: CompatibilityMode
): readonly BloodType[] {
  if (mode === CompatibilityMode.EXACT) {
    return [requestedBloodType];
  }
  return RBC_COMPATIBILITY_MAP[requestedBloodType];
}

/**
 * Check whether a candidate blood type is an exact match for the requested blood type.
 */
export function isExactBloodTypeMatch(
  requestedBloodType: BloodType,
  candidateBloodType: BloodType
): boolean {
  return requestedBloodType === candidateBloodType;
}
