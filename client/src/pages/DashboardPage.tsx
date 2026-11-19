import { useState, useEffect, type FC, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { OrganizationDetail, StaffMember } from '../types/auth';
import { apiFetch } from '../lib/api';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { DonorDashboard } from '../components/dashboard/DonorDashboard';

export const DashboardPage: FC = () => {
  const { user, updateDonorProfile } = useAuth();
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Super Admin state: Organizations management
  const [organizations, setOrganizations] = useState<OrganizationDetail[]>([]);
  const [filterVerified, setFilterVerified] = useState<'all' | 'pending' | 'verified'>('pending');
  const [isLoadingOrgs, setIsLoadingOrgs] = useState(false);
  const [actionOrgId, setActionOrgId] = useState<string | null>(null);

  // Org Manager state: Staff management
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffSuccess, setStaffSuccess] = useState<string | null>(null);

  const donor = user?.donor || (user as any)?.donorProfile;
  const isDonor = user?.role === 'DONOR' && !!donor;
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isOrgManager = user?.role === 'ORG_MANAGER' && !!user?.organization;
  const isOrgStaff = user?.role === 'ORG_STAFF' && !!user?.organization;
  const isOrgMember = isOrgManager || isOrgStaff;

  // 1. Super Admin: Load organizations
  useEffect(() => {
    if (isSuperAdmin) {
      setIsLoadingOrgs(true);
      apiFetch<{ organizations: OrganizationDetail[] }>('/organizations')
        .then((res) => {
          setOrganizations(res.organizations || []);
        })
        .catch((err) => {
          console.error('Failed to load organizations:', err);
        })
        .finally(() => {
          setIsLoadingOrgs(false);
        });
    }
  }, [isSuperAdmin]);

  // 2. Org Manager / Staff: Load staff members
  useEffect(() => {
    if (isOrgMember && user?.organization?.id) {
      apiFetch<{ staff: StaffMember[] }>(`/organizations/${user.organization.id}/staff`)
        .then((res) => {
          setStaffList(res.staff || []);
        })
        .catch((err) => {
          console.error('Failed to load staff list:', err);
        });
    }
  }, [isOrgMember, user?.organization?.id]);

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
    } catch {
      setStatusMessage('حدث خطأ أثناء تحديث حالة الجاهزية.');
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
      await apiFetch<{ organization: any }>(`/organizations/${orgId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified: nextStatus }),
      });

      setOrganizations((prev) =>
        prev.map((org) => (org.id === orgId ? { ...org, isVerified: nextStatus } : org))
      );

      setStatusMessage(
        nextStatus
          ? 'تم توثيق المؤسسة الصحية بنجاح، وتهيئة سجلات المخزون لجميع الزمر.'
          : 'تم تعليق توثيق المؤسسة الصحية.'
      );
    } catch (err: any) {
      setStatusMessage(err.message || 'حدث خطأ أثناء تعديل حالة التوثيق.');
    } finally {
      setActionOrgId(null);
    }
  };

  // Org Manager: Add staff member
  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.organization?.id) return;
    setStaffError(null);
    setStaffSuccess(null);
    setIsAddingStaff(true);

    try {
      const res = await apiFetch<{ staff: StaffMember; message: string }>(
        `/organizations/${user.organization.id}/staff`,
        {
          method: 'POST',
          body: JSON.stringify({
            email: newStaffEmail,
            password: newStaffPassword,
          }),
        }
      );

      setStaffList((prev) => [...prev, res.staff]);
      setStaffSuccess(`تمت إضافة عضو الطاقم الطبي (${res.staff.email}) بنجاح.`);
      setNewStaffEmail('');
      setNewStaffPassword('');
    } catch (err: any) {
      setStaffError(err.message || 'فشل إضافة عضو الطاقم الطبي.');
    } finally {
      setIsAddingStaff(false);
    }
  };

  // Filtered organizations for Super Admin
  const filteredOrganizations = organizations.filter((org) => {
    if (filterVerified === 'pending') return !org.isVerified;
    if (filterVerified === 'verified') return org.isVerified;
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Welcome Header */}
      <DashboardHeader user={user} />

      {/* Global Status Message for non-donor roles */}
      {!isDonor && statusMessage && (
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', color: '#111827', margin: 0 }}>
                  إدارة وتوثيق المؤسسات الصحية (Hospital & CTS Verification)
                </h2>
                <p style={{ color: '#6b7280', fontSize: '0.85rem', margin: '0.25rem 0 0 0' }}>
                  مراجعة طلبات الانضمام واعتماد المستشفيات ومراكز حقن الدم في شبكة التبرع
                </p>
              </div>

              {/* Filter Tabs */}
              <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: '#f3f4f6', padding: '0.25rem', borderRadius: '8px' }}>
                <button
                  type="button"
                  onClick={() => setFilterVerified('pending')}
                  style={{
                    padding: '0.4rem 0.8rem',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    fontWeight: filterVerified === 'pending' ? 600 : 400,
                    backgroundColor: filterVerified === 'pending' ? '#ffffff' : 'transparent',
                    color: filterVerified === 'pending' ? '#b45309' : '#4b5563',
                    boxShadow: filterVerified === 'pending' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                  }}
                >
                  قيد الانتظار ({organizations.filter((o) => !o.isVerified).length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterVerified('verified')}
                  style={{
                    padding: '0.4rem 0.8rem',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    fontWeight: filterVerified === 'verified' ? 600 : 400,
                    backgroundColor: filterVerified === 'verified' ? '#ffffff' : 'transparent',
                    color: filterVerified === 'verified' ? '#15803d' : '#4b5563',
                    boxShadow: filterVerified === 'verified' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                  }}
                >
                  موثقة ({organizations.filter((o) => o.isVerified).length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterVerified('all')}
                  style={{
                    padding: '0.4rem 0.8rem',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    fontWeight: filterVerified === 'all' ? 600 : 400,
                    backgroundColor: filterVerified === 'all' ? '#ffffff' : 'transparent',
                    color: filterVerified === 'all' ? '#111827' : '#4b5563',
                    boxShadow: filterVerified === 'all' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                  }}
                >
                  الكل ({organizations.length})
                </button>
              </div>
            </div>

            {/* Organizations List */}
            {isLoadingOrgs ? (
              <p style={{ textAlign: 'center', color: '#6b7280', padding: '2rem 0' }}>جاري تحميل قائمة المؤسسات...</p>
            ) : filteredOrganizations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem 1rem', backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px dashed #d1d5db' }}>
                <p style={{ color: '#6b7280', margin: 0 }}>
                  {filterVerified === 'pending'
                    ? 'لا توجد مؤسسات تنتظر التوثيق حالياً. جميع المؤسسات معتمدة.'
                    : 'لا توجد مؤسسات مطابقة لهذا التصنيف.'}
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {filteredOrganizations.map((org) => {
                  const isActionLoading = actionOrgId === org.id;
                  return (
                    <div
                      key={org.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '1rem',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        backgroundColor: org.isVerified ? '#ffffff' : '#fffbeb',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: org.type === 'CTS' ? '#991b1b' : '#0369a1' }}>
                            {org.type === 'CTS' ? 'مركز' : 'مستشفى'}
                          </span>
                          <strong style={{ fontSize: '1rem', color: '#111827' }}>{org.name}</strong>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              backgroundColor: org.type === 'CTS' ? '#fee2e2' : '#e0f2fe',
                              color: org.type === 'CTS' ? '#991b1b' : '#0369a1',
                              padding: '0.1rem 0.5rem',
                              borderRadius: '9999px',
                            }}
                          >
                            {org.type === 'CTS' ? 'مركز حقن دم (CTS)' : 'مستشفى (Hospital)'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem', color: '#4b5563', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                          <span>ولاية {org.wilayaCode} {org.wilaya?.nameAr ? `(${org.wilaya.nameAr})` : ''}</span>
                          <span>الهاتف: {org.phone}</span>
                          <span>الطاقم: {org._count?.users || 0}</span>
                          <span>
                            الحالة:{' '}
                            <strong style={{ color: org.isVerified ? '#15803d' : '#b45309' }}>
                              {org.isVerified ? 'معتمدة وموثقة' : 'قيد المراجعة'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() => handleToggleVerification(org.id, org.isVerified)}
                          disabled={isActionLoading}
                          style={{
                            padding: '0.5rem 1rem',
                            borderRadius: '6px',
                            border: 'none',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            cursor: isActionLoading ? 'wait' : 'pointer',
                            backgroundColor: org.isVerified ? '#fee2e2' : '#15803d',
                            color: org.isVerified ? '#b91c1c' : '#ffffff',
                          }}
                        >
                          {isActionLoading
                            ? 'جاري المعالجة...'
                            : org.isVerified
                            ? 'تعليق / إلغاء التوثيق'
                            : 'اعتماد وتوثيق المؤسسة'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. ORG MANAGER & STAFF DASHBOARD                          */}
      {/* ========================================================= */}
      {isOrgMember && user.organization && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Org Profile Header */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', color: '#111827', margin: 0 }}>
                  {user.organization.name}
                </h2>
                <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: '0.25rem 0 0 0' }}>
                  النوع: {user.organization.type === 'CTS' ? 'مركز حقن دم (CTS)' : 'مؤسسة استشفائية (Hospital)'} | ولاية {user.organization.wilayaCode}
                </p>
              </div>
              <span
                style={{
                  backgroundColor: user.organization.isVerified ? '#dcfce7' : '#fef9c3',
                  color: user.organization.isVerified ? '#15803d' : '#854d0e',
                  padding: '0.3rem 0.75rem',
                  borderRadius: '9999px',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                }}
              >
                {user.organization.isVerified ? 'موثقة رسمياً ومفعلة' : 'قيد التدقيق من المشرف العام'}
              </span>
            </div>

            {/* Verification Status Alert */}
            {!user.organization.isVerified ? (
              <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fef3c7', padding: '0.85rem', borderRadius: '8px', color: '#92400e', fontSize: '0.85rem' }}>
                <strong>تنبيه:</strong> مؤسستك مسجلة لكنها قيد التدقيق من قبل المشرف العام. صلاحيات إنشاء طلبات الدم وتعديل المخزون ستُتاح فور اعتماد المؤسسة رسمياً.
              </div>
            ) : (
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.85rem', borderRadius: '8px', color: '#166534', fontSize: '0.85rem' }}>
                <strong>المؤسسة معتمدة:</strong> يمكنك إدارة الطاقم الطبي، وفي الخطوات القادمة ستتمكن من إدارة مخزون الدم وإنشاء طلبات الاستغاثة.
              </div>
            )}
          </div>

          {/* Staff Management (Available to Org Manager) */}
          {isOrgManager && (
            <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', color: '#111827', margin: 0 }}>
                    إدارة الطاقم الطبي للمؤسسة (Medical Staff)
                  </h3>
                  <p style={{ color: '#6b7280', fontSize: '0.85rem', margin: '0.25rem 0 0 0' }}>
                    إضافة الموظفين والأطباء المصرح لهم بإدارة المخزون والتأكيد
                  </p>
                </div>
                <span style={{ fontSize: '0.85rem', color: '#4b5563', backgroundColor: '#f3f4f6', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                  إجمالي الطاقم: {staffList.length}
                </span>
              </div>

              {staffSuccess && (
                <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: '0.6rem 0.8rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                  {staffSuccess}
                </div>
              )}

              {staffError && (
                <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '0.6rem 0.8rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                  {staffError}
                </div>
              )}

              {/* Add Staff Form */}
              <form onSubmit={handleAddStaff} style={{ backgroundColor: '#f9fafb', padding: '1rem', borderRadius: '8px', border: '1px solid #e5e7eb', marginBottom: '1.5rem' }}>
                <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.9rem', color: '#374151' }}>
                  إضافة عضو طاقم جديد (Org Staff)
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.75rem', alignItems: 'flex-end' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#4b5563', marginBottom: '0.25rem' }}>
                      البريد الإلكتروني للطبيب / الموظف
                    </label>
                    <input
                      type="email"
                      required
                      value={newStaffEmail}
                      onChange={(e) => setNewStaffEmail(e.target.value)}
                      placeholder="doctor.ahmed@hospital.dz"
                      style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '0.85rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#4b5563', marginBottom: '0.25rem' }}>
                      كلمة المرور (8 خانات)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newStaffPassword}
                      onChange={(e) => setNewStaffPassword(e.target.value)}
                      placeholder="••••••••"
                      style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '0.85rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isAddingStaff}
                    style={{
                      padding: '0.55rem 1rem',
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: isAddingStaff ? 'wait' : 'pointer',
                    }}
                  >
                    {isAddingStaff ? 'جاري الإضافة...' : 'إضافة الموظف'}
                  </button>
                </div>
              </form>

              {/* Staff Table */}
              <div style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right', fontSize: '0.85rem' }}>
                  <thead style={{ backgroundColor: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                    <tr>
                      <th style={{ padding: '0.6rem 1rem', color: '#4b5563' }}>البريد الإلكتروني</th>
                      <th style={{ padding: '0.6rem 1rem', color: '#4b5563' }}>الدور الوظيفي</th>
                      <th style={{ padding: '0.6rem 1rem', color: '#4b5563' }}>تاريخ الانضمام</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffList.map((s) => (
                      <tr key={s.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '0.6rem 1rem', fontWeight: 500, color: '#111827' }}>{s.email}</td>
                        <td style={{ padding: '0.6rem 1rem' }}>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              padding: '0.15rem 0.5rem',
                              borderRadius: '9999px',
                              backgroundColor: s.role === 'ORG_MANAGER' ? '#e0e7ff' : '#f3f4f6',
                              color: s.role === 'ORG_MANAGER' ? '#3730a3' : '#374151',
                              fontWeight: 600,
                            }}
                          >
                            {s.role === 'ORG_MANAGER' ? 'مدير المؤسسة' : 'طاقم طبي'}
                          </span>
                        </td>
                        <td style={{ padding: '0.6rem 1rem', color: '#6b7280' }}>
                          {new Date(s.createdAt).toLocaleDateString('ar-DZ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
