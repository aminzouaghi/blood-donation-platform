import type { FC } from 'react';
import type { DonorProfile } from '../../types/auth';

interface DonorDashboardProps {
  donor: DonorProfile;
  onToggleAvailability: () => Promise<void>;
  isUpdating: boolean;
}

export const DonorDashboard: FC<DonorDashboardProps> = ({
  donor,
  onToggleAvailability,
  isUpdating,
}) => {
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
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
      {/* Card 1: Blood Group & Availability */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem 0', color: '#374151', fontSize: '1.1rem' }}>معلومات زمرة الدم والجاهزية</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
          <div
            style={{
              backgroundColor: '#dc2626',
              color: '#fff',
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem',
              fontWeight: 'bold',
            }}
          >
            <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>{donor.bloodType.replace('_POS', '+').replace('_NEG', '-')}</bdi>
          </div>
          <div>
            <div style={{ fontWeight: 600, color: '#111827' }}>الزمرة: <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>{donor.bloodType.replace('_POS', '+').replace('_NEG', '-')}</bdi></div>
            <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>الولاية: {donor.wilayaCode}</div>
          </div>
        </div>

        <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.9rem', color: '#374151' }}>حالة الاستعداد للتبرع:</span>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                color: donor.isAvailable ? '#15803d' : '#991b1b',
                backgroundColor: donor.isAvailable ? '#dcfce7' : '#fee2e2',
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px',
              }}
            >
              {donor.isAvailable ? 'متاح للتبرع 🟢' : 'غير متاح حالياً 🔴'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleAvailability}
            disabled={isUpdating}
            style={{
              width: '100%',
              marginTop: '0.5rem',
              padding: '0.6rem',
              backgroundColor: donor.isAvailable ? '#fef2f2' : '#f0fdf4',
              color: donor.isAvailable ? '#b91c1c' : '#15803d',
              border: donor.isAvailable ? '1px solid #fecaca' : '1px solid #bbf7d0',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: isUpdating ? 'wait' : 'pointer',
            }}
          >
            {isUpdating ? 'جاري التحديث...' : donor.isAvailable ? 'تعطيل الجاهزية مؤقتاً' : 'تفعيل الجاهزية الآن'}
          </button>
        </div>
      </div>

      {/* Card 2: Medical Eligibility */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem 0', color: '#374151', fontSize: '1.1rem' }}>الأهلية الزمنية للتبرع</h3>
        {(() => {
          const el = calculateEligibility(donor.lastDonationDate);
          return (
            <div>
              <p
                style={{
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  color: el.eligible ? '#15803d' : '#b45309',
                  marginBottom: '0.5rem',
                }}
              >
                {el.text}
              </p>
              <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>
                تاريخ آخر تبرع مسجل:{' '}
                {donor.lastDonationDate
                  ? new Date(donor.lastDonationDate).toLocaleDateString('ar-DZ')
                  : 'لم يتبرع سابقاً'}
              </p>
              <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '0.5rem' }}>
                وفق إعدادات النظام، يشترط انقضاء 90 يوماً بين كل تبرعين متتاليين لحماية صحة المتبرع.
              </p>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
