import { useState, useEffect, type FC, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { OrganizationType, Wilaya, AuthResponse } from '../types/auth';
import { apiFetch } from '../lib/api';

export const OrgRegisterPage: FC = () => {
  const [name, setName] = useState('');
  const [type, setType] = useState<OrganizationType>('HOSPITAL');
  const [wilayaCode, setWilayaCode] = useState<number>(25);
  const [wilayas, setWilayas] = useState<Wilaya[]>([]);
  const [phone, setPhone] = useState('031885000');
  const [lat, setLat] = useState<number>(36.3622);
  const [lng, setLng] = useState<number>(6.621);
  const [geoStatus, setGeoStatus] = useState<string>('');

  // Manager credentials
  const [managerEmail, setManagerEmail] = useState('');
  const [managerPassword, setManagerPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  // Load wilayas
  useEffect(() => {
    apiFetch<{ wilayas: Wilaya[] }>('/wilayas')
      .then((res) => {
        if (res.wilayas && res.wilayas.length > 0) {
          setWilayas(res.wilayas);
          setWilayaCode(res.wilayas[0].code);
        }
      })
      .catch((err) => {
        console.warn('Could not load wilayas from server, using local fallback:', err);
        setWilayas([
          { code: 25, name: 'Constantine', nameAr: 'قسنطينة' },
          { code: 43, name: 'Mila', nameAr: 'ميلة' },
          { code: 21, name: 'Skikda', nameAr: 'سكيكدة' },
        ]);
      });
  }, []);

  // Browser Geolocation
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('خاصية تحديد الموقع غير مدعومة في متصفحك.');
      return;
    }

    setGeoStatus('جاري تحديد الإحداثيات الجغرافية لمقر المؤسسة...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGeoStatus('تم تحديد إحداثيات المؤسسة بنجاح! ✅');
      },
      () => {
        setGeoStatus('تعذر الوصول للإحداثيات التلقائية؛ يرجى إدخالها يدويًا أو ترك القيم الافتراضية.');
      }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await apiFetch<AuthResponse>('/organizations/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          type,
          wilayaCode: Number(wilayaCode),
          lat: Number(lat),
          lng: Number(lng),
          phone,
          managerEmail,
          managerPassword,
        }),
      });

      // Save token and refresh user context
      localStorage.setItem('blood_network_token', res.token);
      await refreshUser();
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء تسجيل المؤسسة الصحية.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: '560px',
        margin: '2rem auto',
        padding: '2rem',
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        direction: 'rtl',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <span style={{ fontSize: '2.5rem' }}>🏥</span>
        <h2 style={{ color: '#111827', margin: '0.5rem 0' }}>تسجيل مؤسسة صحية جديدة</h2>
        <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: 0 }}>
          انضمام مستشفى أو مركز حقن دم (CTS) لشبكة التبرع وتنسيق الإمداد
        </p>
      </div>

      <div
        style={{
          backgroundColor: '#fefce8',
          border: '1px solid #fef08a',
          color: '#854d0e',
          padding: '0.75rem',
          borderRadius: '8px',
          marginBottom: '1.25rem',
          fontSize: '0.85rem',
        }}
      >
        ℹ️ <strong>ملاحظة للمدير:</strong> بعد إتمام التسجيل، تخضع المؤسسة لتدقيق المشرف العام
        (Super Admin) قبل تفعيل صلاحيات طلب الدم وإدارة المخزون لضمان الرسمية والموثوقية.
      </div>

      {error && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '0.75rem',
            borderRadius: '6px',
            marginBottom: '1rem',
            fontSize: '0.875rem',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Section 1: Organization Data */}
        <div style={{ borderBottom: '1px solid #f3f4f6', paddingBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1rem', color: '#374151', margin: '0 0 0.75rem 0' }}>
            1. بيانات المؤسسة الصحية
          </h3>

          <div style={{ marginBottom: '0.75rem' }}>
            <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              اسم المؤسسة الرسمي
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: المؤسسة العمومية الاستشفائية ديدوش مراد"
              style={{
                width: '100%',
                padding: '0.6rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                نوع المؤسسة
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OrganizationType)}
                style={{
                  width: '100%',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  boxSizing: 'border-box',
                  backgroundColor: '#fff',
                }}
              >
                <option value="HOSPITAL">مستشفى (Hospital)</option>
                <option value="CTS">مركز حقن الدم (CTS)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                الولاية
              </label>
              <select
                value={wilayaCode}
                onChange={(e) => setWilayaCode(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  boxSizing: 'border-box',
                  backgroundColor: '#fff',
                }}
              >
                {wilayas.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} - {w.nameAr} ({w.name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '0.75rem' }}>
            <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              رقم الهاتف الثابت أو الإداري للمؤسسة
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="مثال: 031885000 أو 0550112233"
              style={{
                width: '100%',
                padding: '0.6rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ backgroundColor: '#f9fafb', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#374151' }}>إحداثيات المؤسسة (Lat/Lng):</span>
              <button
                type="button"
                onClick={handleDetectLocation}
                style={{
                  fontSize: '0.75rem',
                  backgroundColor: '#e5e7eb',
                  border: 'none',
                  padding: '0.3rem 0.6rem',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                📍 تحديد الموقع الحالي
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(parseFloat(e.target.value))}
                placeholder="Latitude"
                style={{ padding: '0.4rem', fontSize: '0.85rem', borderRadius: '4px', border: '1px solid #d1d5db' }}
              />
              <input
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(parseFloat(e.target.value))}
                placeholder="Longitude"
                style={{ padding: '0.4rem', fontSize: '0.85rem', borderRadius: '4px', border: '1px solid #d1d5db' }}
              />
            </div>
            {geoStatus && <p style={{ fontSize: '0.75rem', color: '#4b5563', margin: '0.4rem 0 0 0' }}>{geoStatus}</p>}
          </div>
        </div>

        {/* Section 2: Manager Account Data */}
        <div>
          <h3 style={{ fontSize: '1rem', color: '#374151', margin: '0 0 0.75rem 0' }}>
            2. حساب مدير المؤسسة (Org Manager)
          </h3>

          <div style={{ marginBottom: '0.75rem' }}>
            <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              البريد الإلكتروني المهني للمدير
            </label>
            <input
              type="email"
              required
              value={managerEmail}
              onChange={(e) => setManagerEmail(e.target.value)}
              placeholder="manager@hospital.dz"
              style={{
                width: '100%',
                padding: '0.6rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              كلمة المرور (8 خانات على الأقل تشمل أرقاماً وحروفاً)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={managerPassword}
              onChange={(e) => setManagerPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: '100%',
                padding: '0.6rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            backgroundColor: isSubmitting ? '#9ca3af' : '#0284c7',
            color: '#ffffff',
            padding: '0.75rem',
            borderRadius: '6px',
            border: 'none',
            fontSize: '1rem',
            fontWeight: 600,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            marginTop: '0.5rem',
          }}
        >
          {isSubmitting ? 'جاري تسجيل المؤسسة...' : 'تسجيل المؤسسة وحساب المدير'}
        </button>
      </form>

      <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.875rem' }}>
        <span style={{ color: '#6b7280' }}>لديك حساب مدير بالفعل؟ </span>
        <Link to="/login" style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'none' }}>
          تسجيل الدخول
        </Link>
      </div>
    </div>
  );
};
