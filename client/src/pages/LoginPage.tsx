import { useState, type FC, type FormEvent } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LoginPage: FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'فشل تسجيل الدخول. تحقق من البريد أو كلمة المرور.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div style={{
      maxWidth: '440px',
      margin: '3rem auto',
      padding: '2rem',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
      direction: 'rtl',
      fontFamily: 'system-ui, sans-serif'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <span style={{ fontSize: '2.5rem' }}>🩸</span>
        <h2 style={{ color: '#111827', margin: '0.5rem 0' }}>تسجيل الدخول</h2>
        <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: 0 }}>
          منصة تنسيق التبرع بالدم بالجزائر (Blood Network)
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
            placeholder="example@bloodnetwork.dz"
            style={{
              width: '100%',
              padding: '0.6rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              fontSize: '0.95rem',
              boxSizing: 'border-box'
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
            كلمة المرور
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{
              width: '100%',
              padding: '0.6rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              fontSize: '0.95rem',
              boxSizing: 'border-box'
            }}
          />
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
          {isSubmitting ? 'جاري التحقق...' : 'دخول'}
        </button>
      </form>

      {/* Quick Login Test Profiles */}
      <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #f3f4f6' }}>
        <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6b7280', margin: '0 0 0.75rem 0' }}>
          ⚡ تجربة سريعة للحسابات النموذجية (Demo Accounts):
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => handleQuickLogin('admin@bloodnetwork.dz', 'AdminPassword123!')}
            style={{ padding: '0.4rem', fontSize: '0.75rem', border: '1px solid #e5e7eb', borderRadius: '4px', backgroundColor: '#f9fafb', cursor: 'pointer' }}
          >
            👑 المشرف العام
          </button>
          <button
            type="button"
            onClick={() => handleQuickLogin('manager.cts@bloodnetwork.dz', 'Password123!')}
            style={{ padding: '0.4rem', fontSize: '0.75rem', border: '1px solid #e5e7eb', borderRadius: '4px', backgroundColor: '#f9fafb', cursor: 'pointer' }}
          >
            🏥 مدير CTS قسنطينة
          </button>
          <button
            type="button"
            onClick={() => handleQuickLogin('staff.didouche@bloodnetwork.dz', 'Password123!')}
            style={{ padding: '0.4rem', fontSize: '0.75rem', border: '1px solid #e5e7eb', borderRadius: '4px', backgroundColor: '#f9fafb', cursor: 'pointer' }}
          >
            👨‍⚕️ طاقم مستشفى ديدوش
          </button>
          <button
            type="button"
            onClick={() => handleQuickLogin('karim.onegat@example.dz', 'Password123!')}
            style={{ padding: '0.4rem', fontSize: '0.75rem', border: '1px solid #e5e7eb', borderRadius: '4px', backgroundColor: '#f9fafb', cursor: 'pointer' }}
          >
            🩸 متبرع كريم (O-)
          </button>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div>
          <span style={{ color: '#6b7280' }}>أنت متبرع جديد؟ </span>
          <Link to="/register-donor" style={{ color: '#dc2626', fontWeight: 600, textDecoration: 'none' }}>
            سجّل ملفك الآن
          </Link>
        </div>
        <div>
          <span style={{ color: '#6b7280' }}>تمثل مستشفى أو مركز حقن دم؟ </span>
          <Link to="/register-org" style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'none' }}>
            تسجيل مؤسسة صحية
          </Link>
        </div>
      </div>
    </div>
  );
};
