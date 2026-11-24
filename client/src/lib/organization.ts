export type OrganizationStatus = 'pending' | 'verified' | 'suspended' | 'archived';

/**
 * اشتقاق حالة المؤسسة بحسب القرار 12 المعتمد في PROJECT_CONTEXT.md:
 * - مؤرشفة (archived): archivedAt != null
 * - موثقة (verified): isVerified = true
 * - معلّقة (suspended): isVerified = false و suspendedAt != null و archivedAt = null
 * - قيد التدقيق (pending): isVerified = false و suspendedAt = null و archivedAt = null
 */
export function getOrgStatus(org: {
  isVerified: boolean;
  suspendedAt?: string | null;
  archivedAt?: string | null;
}): OrganizationStatus {
  if (org.archivedAt) return 'archived';
  if (org.isVerified) return 'verified';
  if (org.suspendedAt) return 'suspended';
  return 'pending';
}
