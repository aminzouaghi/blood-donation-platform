import { useState, useEffect, type FC } from 'react';
import { useAuth } from '../context/AuthContext';
import { OrganizationDetail } from '../types/auth';
import { apiFetch } from '../lib/api';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { DonorDashboard } from '../components/dashboard/DonorDashboard';
import { SuperAdminDashboard } from '../components/dashboard/SuperAdminDashboard';
import { OrgDashboard } from '../components/dashboard/OrgDashboard';

export const DashboardPage: FC = () => {
  const { user, updateDonorProfile } = useAuth();
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Super Admin state: Organizations management
  const [organizations, setOrganizations] = useState<OrganizationDetail[]>([]);
  const [archivedOrganizations, setArchivedOrganizations] = useState<OrganizationDetail[]>([]);
  const [isLoadingOrgs, setIsLoadingOrgs] = useState(false);
  const [actionOrgId, setActionOrgId] = useState<string | null>(null);

  const donor = user?.donor || (user as any)?.donorProfile;
  const isDonor = user?.role === 'DONOR' && !!donor;
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isOrgManager = user?.role === 'ORG_MANAGER' && !!user?.organization;
  const isOrgStaff = user?.role === 'ORG_STAFF' && !!user?.organization;
  const isOrgMember = isOrgManager || isOrgStaff;

  // 1. Super Admin: Load organizations (both active and archived)
  const loadOrganizations = async () => {
    setIsLoadingOrgs(true);
    try {
      const [activeRes, archivedRes] = await Promise.all([
        apiFetch<{ organizations: OrganizationDetail[] }>('/organizations'),
        apiFetch<{ organizations: OrganizationDetail[] }>('/organizations?status=archived'),
      ]);
      setOrganizations(activeRes.organizations || []);
      setArchivedOrganizations(archivedRes.organizations || []);
    } catch (err) {
      console.error('Failed to load organizations:', err);
    } finally {
      setIsLoadingOrgs(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      loadOrganizations();
    }
  }, [isSuperAdmin]);

  if (!user) return null;

  // Donor availability toggle
  const handleToggleAvailability = async () => {
    if (!donor) return;
    setIsUpdating(true);
    setStatusMessage(null);
    try {
      const nextAvailability = !donor.isAvailable;
      await updateDonorProfile({ isAvailable: nextAvailability });
      setStatusMessage(
        nextAvailability
          ? 'تم تفعيل جاهزيتك للتبرع. ستصلك التنبيهات عند وجود حاجة مطابقة.'
          : 'تم إيقاف جاهزيتك مؤقتًا، ولن تصلك تنبيهات حتى تعيد تفعيلها.'
      );
    } catch (err: any) {
      if (!err?.handled) {
        setStatusMessage('حدث خطأ أثناء تحديث حالة الجاهزية.');
      }
    } finally {
      setIsUpdating(false);
    }
  };

  // Super Admin: Toggle verification
  const handleToggleVerification = async (orgId: string, currentStatus: boolean) => {
    setActionOrgId(orgId);
    setStatusMessage(null);
    try {
      const nextStatus = !currentStatus;
      const res = await apiFetch<{ organization: any }>(`/organizations/${orgId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified: nextStatus }),
      });

      setOrganizations((prev) =>
        prev.map((org) => (org.id === orgId ? { ...org, ...res.organization } : org))
      );

      setStatusMessage(
        nextStatus
          ? 'تم توثيق المؤسسة الصحية بنجاح، وتهيئة سجلات المخزون لجميع الزمر.'
          : 'تم تعليق توثيق المؤسسة الصحية.'
      );
    } catch (err: any) {
      if (!err?.handled) {
        setStatusMessage(err.message || 'حدث خطأ أثناء تعديل حالة التوثيق.');
      }
    } finally {
      setActionOrgId(null);
    }
  };

  // Super Admin: Archive organization (reject / soft delete)
  const handleArchiveOrganization = async (orgId: string, reason?: string) => {
    setActionOrgId(orgId);
    setStatusMessage(null);
    try {
      const targetOrg = organizations.find((o) => o.id === orgId);
      const res = await apiFetch<{ organization: OrganizationDetail; message: string }>(
        `/organizations/${orgId}/archive`,
        {
          method: 'PATCH',
          body: JSON.stringify({ reason }),
        }
      );

      setOrganizations((prev) => prev.filter((o) => o.id !== orgId));
      setArchivedOrganizations((prev) => [
        {
          ...res.organization,
          _count: targetOrg?._count || res.organization._count,
          wilaya: targetOrg?.wilaya || res.organization.wilaya,
        },
        ...prev.filter((o) => o.id !== orgId),
      ]);
      setStatusMessage(res.message || 'تمت أرشفة المؤسسة بنجاح.');
    } catch (err: any) {
      throw err;
    } finally {
      setActionOrgId(null);
    }
  };

  // Super Admin: Restore archived organization
  const handleRestoreOrganization = async (orgId: string) => {
    setActionOrgId(orgId);
    setStatusMessage(null);
    try {
      const targetOrg = archivedOrganizations.find((o) => o.id === orgId);
      const res = await apiFetch<{ organization: OrganizationDetail; message: string }>(
        `/organizations/${orgId}/restore`,
        {
          method: 'PATCH',
        }
      );

      setArchivedOrganizations((prev) => prev.filter((o) => o.id !== orgId));
      setOrganizations((prev) => [
        {
          ...res.organization,
          _count: targetOrg?._count || res.organization._count,
          wilaya: targetOrg?.wilaya || res.organization.wilaya,
        },
        ...prev.filter((o) => o.id !== orgId),
      ]);
      setStatusMessage(res.message || 'تمت استعادة المؤسسة بنجاح.');
    } catch (err: any) {
      throw err;
    } finally {
      setActionOrgId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Welcome Header */}
      <DashboardHeader user={user} />

      {/* Global Status Message for non-donor and non-admin roles */}
      {!isDonor && !isSuperAdmin && statusMessage && (
        <div
          style={{
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            color: '#166534',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            fontSize: '0.9rem',
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. DONOR DASHBOARD                                        */}
      {/* ========================================================= */}
      {isDonor && donor && (
        <DonorDashboard
          donor={donor}
          onToggleAvailability={handleToggleAvailability}
          isUpdating={isUpdating}
          statusMessage={statusMessage}
        />
      )}

      {/* ========================================================= */}
      {/* 2. SUPER ADMIN DASHBOARD: ORGANIZATION VERIFICATION       */}
      {/* ========================================================= */}
      {isSuperAdmin && (
        <SuperAdminDashboard
          organizations={organizations}
          archivedOrganizations={archivedOrganizations}
          isLoadingOrgs={isLoadingOrgs}
          actionOrgId={actionOrgId}
          statusMessage={statusMessage}
          onToggleVerification={handleToggleVerification}
          onArchiveOrganization={handleArchiveOrganization}
          onRestoreOrganization={handleRestoreOrganization}
          onRefreshOrgs={loadOrganizations}
        />
      )}

      {/* ========================================================= */}
      {/* 3. ORG MANAGER & STAFF DASHBOARD                          */}
      {/* ========================================================= */}
      {isOrgMember && user.organization && (
        <OrgDashboard user={user} />
      )}
    </div>
  );
};
