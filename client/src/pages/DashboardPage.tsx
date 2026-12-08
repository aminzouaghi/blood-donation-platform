import { useState, useEffect, type FC } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LayoutGrid,
  Building2,
  Activity,
  Boxes,
  FileText,
  Bell,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OrganizationDetail } from '../types/auth';
import { apiFetch } from '../lib/api';
import { getOrgStatus } from '../lib/organization';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { DashboardLayout, type SidebarNavItem } from '../components/dashboard/DashboardLayout';
import { DonorDashboard, type DonorPage } from '../components/dashboard/DonorDashboard';
import { SuperAdminDashboard, type SuperAdminPage } from '../components/dashboard/SuperAdminDashboard';
import { OrgDashboard, type OrgPage } from '../components/dashboard/OrgDashboard';

export const DashboardPage: FC = () => {
  const { user, updateDonorProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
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
          ? 'تم تفعيل جاهزيتك للتبرع في ملفك الشخصي.'
          : 'تم إيقاف جاهزيتك للتبرع مؤقتًا.'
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
          ? 'تم توثيق المؤسسة الصحية بنجاح واعتماد حسابها.'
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

  const rawTab = searchParams.get('tab');

  // Role-specific sidebar items & validated active page
  const pendingOrgsCount = organizations.filter((o) => !o.isVerified).length;
  const orgStatus = isOrgMember && user.organization ? getOrgStatus(user.organization) : null;
  const isOrgPending = orgStatus === 'pending';

  let sidebarItems: SidebarNavItem[] = [];
  let activePage = '';

  if (isSuperAdmin) {
    sidebarItems = [
      {
        id: 'overview',
        label: 'نظرة عامة',
        icon: LayoutGrid,
      },
      {
        id: 'organizations',
        label: 'المؤسسات الصحية',
        icon: Building2,
        badgeCount: pendingOrgsCount > 0 ? pendingOrgsCount : undefined,
      },
      {
        id: 'blood-requests',
        label: 'مراقبة طلبات الدم',
        icon: Activity,
      },
    ];
    activePage =
      rawTab === 'overview' || rawTab === 'organizations' || rawTab === 'blood-requests'
        ? rawTab
        : 'overview';
  } else if (isOrgMember) {
    sidebarItems = [
      { id: 'overview', label: 'نظرة عامة', icon: LayoutGrid },
      { id: 'stock', label: 'مخزون الدم', icon: Boxes, locked: isOrgPending },
      { id: 'requests', label: 'طلبات الدم', icon: FileText, locked: isOrgPending },
      { id: 'alerts', label: 'التنبيهات', icon: Bell, locked: isOrgPending },
      ...(isOrgManager
        ? [{ id: 'staff', label: 'فريق العمل', icon: Users }]
        : []),
    ];
    const validOrgTabs: OrgPage[] = isOrgManager
      ? ['overview', 'stock', 'requests', 'alerts', 'staff']
      : ['overview', 'stock', 'requests', 'alerts'];
    activePage = validOrgTabs.includes(rawTab as OrgPage)
      ? (rawTab as OrgPage)
      : 'overview';
  } else if (isDonor) {
    sidebarItems = [
      { id: 'overview', label: 'نظرة عامة', icon: LayoutGrid },
      { id: 'alerts', label: 'تنبيهات التبرع', icon: Bell },
      { id: 'profile', label: 'الملف والخصوصية', icon: ShieldCheck },
    ];
    const validDonorTabs: DonorPage[] = ['overview', 'alerts', 'profile'];
    activePage = validDonorTabs.includes(rawTab as DonorPage)
      ? (rawTab as DonorPage)
      : 'overview';
  }

  const handleSelectPage = (pageId: string) => {
    setSearchParams({ tab: pageId });
  };

  return (
    <DashboardLayout
      items={sidebarItems}
      activeId={activePage}
      onSelect={handleSelectPage}
    >
      {/* Welcome Header (Persistent across all role pages) */}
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
          activePage={activePage as DonorPage}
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
          activePage={activePage as SuperAdminPage}
          onToggleVerification={handleToggleVerification}
          onArchiveOrganization={handleArchiveOrganization}
          onRestoreOrganization={handleRestoreOrganization}
          onRefreshOrgs={loadOrganizations}
          onNavigatePage={(page) => handleSelectPage(page)}
        />
      )}

      {/* ========================================================= */}
      {/* 3. ORG MANAGER & STAFF DASHBOARD                          */}
      {/* ========================================================= */}
      {isOrgMember && user.organization && (
        <OrgDashboard
          user={user}
          activePage={activePage as OrgPage}
          onNavigatePage={(page) => handleSelectPage(page)}
        />
      )}
    </DashboardLayout>
  );
};
