import { useState, useEffect, type FC, type FormEvent } from 'react';
import type { User, StaffMember } from '../../types/auth';
import { apiFetch } from '../../lib/api';

interface OrgDashboardProps {
  user: User;
}

export const OrgDashboard: FC<OrgDashboardProps> = ({ user }) => {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffSuccess, setStaffSuccess] = useState<string | null>(null);

  const isOrgManager = user.role === 'ORG_MANAGER';
  const org = user.organization;

  // Load staff members (exact existing behavior preserved for Commit 2)
  useEffect(() => {
    if (org?.id) {
      apiFetch<{ staff: StaffMember[] }>(`/organizations/${org.id}/staff`)
        .then((res) => {
          setStaffList(res.staff || []);
        })
        .catch((err) => {
          console.error('Failed to load staff list:', err);
        });
    }
  }, [org?.id]);

  if (!org) return null;

  // Add staff member
  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!org.id) return;
    setStaffError(null);
    setStaffSuccess(null);
    setIsAddingStaff(true);

    try {
      const res = await apiFetch<{ staff: StaffMember; message: string }>(
        `/organizations/${org.id}/staff`,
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
      if (!err?.handled) {
        setStaffError(err.message || 'فشل إضافة عضو الطاقم الطبي.');
      }
    } finally {
      setIsAddingStaff(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Org Profile Header */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', color: '#111827', margin: 0 }}>
              {org.name}
            </h2>
            <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: '0.25rem 0 0 0' }}>
              النوع: {org.type === 'CTS' ? 'مركز حقن دم (CTS)' : 'مؤسسة استشفائية (Hospital)'} | ولاية {org.wilayaCode}
            </p>
          </div>
          <span
            style={{
              backgroundColor: org.isVerified ? '#dcfce7' : '#fef9c3',
              color: org.isVerified ? '#15803d' : '#854d0e',
              padding: '0.3rem 0.75rem',
              borderRadius: '9999px',
              fontWeight: 600,
              fontSize: '0.8rem',
            }}
          >
            {org.isVerified ? 'موثقة رسمياً ومفعلة' : 'قيد التدقيق من المشرف العام'}
          </span>
        </div>

        {/* Verification Status Alert */}
        {!org.isVerified ? (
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
  );
};
