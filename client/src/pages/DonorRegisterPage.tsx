import { useState, useEffect, type FC, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BloodType, Wilaya } from '../types/auth';
import { apiFetch } from '../lib/api';

export const DonorRegisterPage: FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bloodType, setBloodType] = useState<BloodType>('O_POS');
  const [wilayaCode, setWilayaCode] = useState<number>(25);
  const [wilayas, setWilayas] = useState<Wilaya[]>([]);
  const [phone, setPhone] = useState('0550123456');
  const [lat, setLat] = useState<number>(36.365);
  const [lng, setLng] = useState<number>(6.6147);
  const [geoStatus, setGeoStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { registerDonor } = useAuth();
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

    setGeoStatus('جاري تحديد الإحداثيات الجغرافية...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGeoStatus('تم تحديد موقعك بدقة بنجاح! ✅');
      },
      () => {
        setGeoStatus('تعذر الوصول للإحداثيات التلقائية؛ تم ضبط الإحداثيات الافتراضية لقسنطينة.');
      }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await registerDonor({
        email,
        password,
        bloodType,
        wilayaCode: Number(wilayaCode),
        phone,
        lat: Number(lat),
        lng: Number(lng),
      });

      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء تسجيل حساب المتبرع.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      maxWidth: '520px',
      margin: '2rem auto',
      padding: '2rem',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
      direction: 'rtl',
      fontFamily: 'system-ui, sans-serif'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <span style={{ fontSize: '2.5rem' }}>🩸</span>
        <h2 style={{ color: '#111827', margin: '0.5rem 0' }}>تسجيل متبرع جديد</h2>
        <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: 0 }}>
          انضم لشبكة التبرع بالدم وساهم في إنقاذ الأرواح في ولايتك والولايات المجاورة
        </p>
      </div>

      {error && (
        <div style={{
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#b91c1c',
          padding: '0.75rem',
          borderRadius: '6px',
          marginBottom: '1rem',
          fontSize: '0.875rem'
        }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
            البريد الإلكتروني
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="donor@example.dz"
            style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #d1d5db', boxSizing: 'border-box' }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
            كلمة المرور (8 أحرف على الأقل تحتوي حروف وأرقام)
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #d1d5db', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              فصيلة الدم
            </label>
            <select
              value={bloodType}
              onChange={(e) => setBloodType(e.target.value as BloodType)}
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #d1d5db', boxSizing: 'border-box', backgroundColor: '#fff' }}
            >
              <option value="O_NEG">O- (معطي عام)</option>
              <option value="O_POS">O+</option>
              <option value="A_NEG">A-</option>
              <option value="A_POS">A+</option>
              <option value="B_NEG">B-</option>
              <option value="B_POS">B+</option>
              <option value="AB_NEG">AB-</option>
              <option value="AB_POS">AB+ (مستقبل عام)</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              الولاية
            </label>
            <select
              value={wilayaCode}
              onChange={(e) => setWilayaCode(Number(e.target.value))}
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #d1d5db', boxSizing: 'border-box', backgroundColor: '#fff' }}
            >
              {wilayas.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code} - {w.nameAr} ({w.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
            رقم الهاتف النقال (سري - لا يظهر للمستشفى إلا بعد قبولك للطلب)
          </label>
          <input
            type="tel"
            required
            pattern="^(0|\+213)[5-7][0-9]{8}$"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0550112233"
            style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #d1d5db', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ backgroundColor: '#f9fafb', padding: '0.85rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>إحداثيات الموقع التقريبي:</span>
            <button
              type="button"
              onClick={handleDetectLocation}
              style={{ fontSize: '0.75rem', backgroundColor: '#e5e7eb', border: 'none', padding: '0.3rem 0.6rem', borderRadius: '4px', cursor: 'pointer' }}
            >
              📍 تحديد موقعي الحالي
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

        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            backgroundColor: isSubmitting ? '#9ca3af' : '#dc2626',
            color: '#ffffff',
            padding: '0.75rem',
            borderRadius: '6px',
            border: 'none',
            fontSize: '1rem',
            fontWeight: 600,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            marginTop: '0.5rem'
          }}
        >
          {isSubmitting ? 'جاري إنشاء الحساب...' : 'تسجيل الملف'}
        </button>
      </form>

      <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.875rem' }}>
        <span style={{ color: '#6b7280' }}>لديك حساب بالفعل؟ </span>
        <Link to="/login" style={{ color: '#dc2626', fontWeight: 600, textDecoration: 'none' }}>
          تسجيل الدخول
        </Link>
      </div>
    </div>
  );
};
