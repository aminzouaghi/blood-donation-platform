import { useState, type FC } from 'react';
import { useAuth } from '../context/AuthContext';

export const DashboardPage: FC = () => {
  const { user, updateDonorProfile } = useAuth();
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!user) return null;

  const isDonor = user.role === 'DONOR' && user.donor;
  const isOrgMember = (user.role === 'ORG_MANAGER' || user.role === 'ORG_STAFF') && user.organization;
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  // Donor availability toggle
  const handleToggleAvailability = async () => {
    if (!user.donor) return;
    setIsUpdating(true);
    setStatusMessage(null);
    try {
      const nextAvailability = !user.donor.isAvailable;
      await updateDonorProfile({ isAvailable: nextAvailability });
      setStatusMessage(
        nextAvailability
          ? 'تم تفعيل جاهزيتك للتبرع بنجاح! ستصلك التنبيهات عند وجود حاجة مطابقة. ✅'
          : 'تم إيقاف جاهزيتك للتبرع مؤقتاً. لن تتلقى تنبيهات حتى تعيد تفعيلها. ⏸️'
      );
    } catch {
      setStatusMessage('حدث خطأ أثناء تحديث حالة الجاهزية.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Eligibility calculation (90 days)
  const calculateEligibility = (lastDateStr: string | null) => {
    if (!lastDateStr) return { eligible: true, text: 'مؤهل للتبرع فوراً (لا يوجد سجل تبرع حديث).' };
    const lastDate = new Date(lastDateStr);
    const diffDays = Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 90) {
      return { eligible: true, text: `مؤهل للتبرع (مر ${diffDays} يوماً على آخر تبرع).` };
    } else {
      return { eligible: false, text: `غير مؤهل مؤقتاً (مر ${diffDays} يوماً فقط، يلزم 90 يوماً على الأقل).` };
    }
  };

  return (
    <div style={{ maxWidth: '900px', margin: '2rem auto', padding: '0 1rem', direction: 'rtl', fontFamily: 'system-ui, sans-serif' }}>
      {/* Welcome Header */}
      <div style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        padding: '1.5rem',
        marginBottom: '1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', margin: 0, color: '#111827' }}>
            مرحباً بك، {user.email}
          </h1>
          <p style={{ color: '#6b7280', margin: '0.35rem 0 0 0', fontSize: '0.9rem' }}>
            تم تسجيل دخولك بنجاح إلى منصة شبكة الدم (الخطوة 2: نظام المصادقة والصلاحيات جاهز).
          </p>
        </div>
        <span style={{
          backgroundColor: '#fee2e2',
          color: '#991b1b',
          padding: '0.4rem 0.8rem',
          borderRadius: '9999px',
          fontWeight: 600,
          fontSize: '0.875rem'
        }}>
          {user.role}
        </span>
      </div>

      {statusMessage && (
        <div style={{
          backgroundColor: '#f0fdf4',
          border: '1px solid #bbf7d0',
          color: '#166534',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          marginBottom: '1.5rem',
          fontSize: '0.9rem'
        }}>
          {statusMessage}
        </div>
      )}

      {/* DONOR DASHBOARD */}
      {isDonor && user.donor && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
          {/* Card 1: Blood Group & Availability */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', color: '#374151', fontSize: '1.1rem' }}>معلومات زمرة الدم والجاهزية</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{
                backgroundColor: '#dc2626',
                color: '#fff',
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.4rem',
                fontWeight: 'bold'
              }}>
                {user.donor.bloodType.replace('_POS', '+').replace('_NEG', '-')}
              </div>
              <div>
                <div style={{ fontWeight: 600, color: '#111827' }}>الزمرة: {user.donor.bloodType}</div>
                <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>الولاية: {user.donor.wilayaCode}</div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.9rem', color: '#374151' }}>حالة الاستعداد للتبرع:</span>
                <span style={{
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: user.donor.isAvailable ? '#15803d' : '#991b1b',
                  backgroundColor: user.donor.isAvailable ? '#dcfce7' : '#fee2e2',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px'
                }}>
                  {user.donor.isAvailable ? 'متاح للتبرع 🟢' : 'غير متاح حالياً 🔴'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleAvailability}
                disabled={isUpdating}
                style={{
                  width: '100%',
                  marginTop: '0.5rem',
                  padding: '0.6rem',
                  backgroundColor: user.donor.isAvailable ? '#fef2f2' : '#f0fdf4',
                  color: user.donor.isAvailable ? '#b91c1c' : '#15803d',
                  border: user.donor.isAvailable ? '1px solid #fecaca' : '1px solid #bbf7d0',
                  borderRadius: '6px',
                  fontWeight: 600,
                  cursor: isUpdating ? 'wait' : 'pointer'
                }}
              >
                {isUpdating ? 'جاري التحديث...' : user.donor.isAvailable ? 'تعطيل الجاهزية مؤقتاً' : 'تفعيل الجاهزية الآن'}
              </button>
            </div>
          </div>

          {/* Card 2: Medical Eligibility */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', color: '#374151', fontSize: '1.1rem' }}>الأهلية الزمنية للتبرع</h3>
            {(() => {
              const el = calculateEligibility(user.donor.lastDonationDate);
              return (
                <div>
                  <p style={{
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: el.eligible ? '#15803d' : '#b45309',
                    marginBottom: '0.5rem'
                  }}>
                    {el.text}
                  </p>
                  <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>
                    تاريخ آخر تبرع مسجل: {user.donor.lastDonationDate ? new Date(user.donor.lastDonationDate).toLocaleDateString('ar-DZ') : 'لم يتبرع سابقاً'}
                  </p>
                  <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '0.5rem' }}>
                    وفق إعدادات النظام، يشترط انقضاء 90 يوماً بين كل تبرعين متتاليين لحماية صحة المتبرع.
                  </p>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ORGANIZATION MEMBER DASHBOARD */}
      {isOrgMember && user.organization && (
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
            <span style={{
              backgroundColor: user.organization.isVerified ? '#dcfce7' : '#fef9c3',
              color: user.organization.isVerified ? '#15803d' : '#854d0e',
              padding: '0.3rem 0.75rem',
              borderRadius: '9999px',
              fontWeight: 600,
              fontSize: '0.8rem'
            }}>
              {user.organization.isVerified ? 'موثقة رسمياً ✅' : 'قيد التدقيق من المشرف ⏳'}
            </span>
          </div>

          <div style={{ backgroundColor: '#f9fafb', borderRadius: '8px', padding: '1rem', marginTop: '1rem' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', color: '#374151' }}>المراحل القادمة المتاحة لمؤسستك:</h4>
            <ul style={{ margin: 0, paddingRight: '1.25rem', color: '#4b5563', fontSize: '0.9rem' }}>
              <li>المرحلة 3: تسجيل وتوثيق المؤسسات من قبل المشرف العام.</li>
              <li>المرحلة 4: إدارة مخزون الدم الحي (Blood Stock).</li>
              <li>المرحلة 5: إنشاء طلب دم عاجل ومطابقة الفصائل.</li>
            </ul>
          </div>
        </div>
      )}

      {/* SUPER ADMIN DASHBOARD */}
      {isSuperAdmin && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', color: '#111827', margin: '0 0 0.5rem 0' }}>
            لوحة الإشراف العام للمنصة (Super Admin)
          </h2>
          <p style={{ color: '#4b5563', fontSize: '0.9rem' }}>
            بصفتك المشرف العام، لديك الصلاحية الكاملة لتوثيق المؤسسات الطبية ومراقبة سجلات التدقيق (Audit Logs) وتعديل إعدادات التوسع الجغرافي.
          </p>
          <div style={{ marginTop: '1rem', padding: '1rem', backgroundColor: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
            <span style={{ fontWeight: 600, color: '#1e40af' }}>جاهزية الخطوة 3:</span>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#1e3a8a' }}>
              في الخطوة 3 سنقوم ببناء واجهة اعتماد المستشفيات ومراكز الـ CTS الجديدة والتحقق من ملفاتها.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
