import { useState, type FC } from 'react';
import type { OrganizationDetail } from '../../types/auth';

interface SuperAdminDashboardProps {
  organizations: OrganizationDetail[];
  isLoadingOrgs: boolean;
  actionOrgId: string | null;
  statusMessage?: string | null;
  onToggleVerification: (orgId: string, currentStatus: boolean) => Promise<void>;
}

export const SuperAdminDashboard: FC<SuperAdminDashboardProps> = ({
  organizations,
  isLoadingOrgs,
  actionOrgId,
  onToggleVerification,
}) => {
  const [filterVerified, setFilterVerified] = useState<'all' | 'pending' | 'verified'>('pending');

  const filteredOrganizations = organizations.filter((org) => {
    if (filterVerified === 'pending') return !org.isVerified;
    if (filterVerified === 'verified') return org.isVerified;
    return true;
  });

  return (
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
                      onClick={() => onToggleVerification(org.id, org.isVerified)}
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
  );
};
