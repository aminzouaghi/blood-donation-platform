import { type FC } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Navbar: FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'مشرف عام (Super Admin)';
      case 'ORG_MANAGER':
        return 'مدير مؤسسة (Org Manager)';
      case 'ORG_STAFF':
        return 'طاقم طبي (Org Staff)';
      case 'DONOR':
        return 'متبرع (Donor)';
      default:
        return role;
    }
  };

  return (
    <nav style={{
      backgroundColor: '#ffffff',
      borderBottom: '1px solid #e5e7eb',
      padding: '0.75rem 1.5rem',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      direction: 'rtl',
      fontFamily: 'system-ui, sans-serif'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <Link to="/dashboard" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.5rem' }}>🩸</span>
          <span style={{ fontSize: '1.25rem', fontWeight: 'bold', color: '#dc2626' }}>شبكة الدم</span>
        </Link>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {user ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontSize: '0.875rem' }}>
              <span style={{ fontWeight: 600, color: '#1f2937' }}>{user.email}</span>
              <span style={{
                fontSize: '0.75rem',
                backgroundColor: '#fee2e2',
                color: '#991b1b',
                padding: '0.1rem 0.5rem',
                borderRadius: '9999px',
                marginTop: '0.2rem'
              }}>
                {getRoleLabel(user.role)}
              </span>
            </div>

            <button
              onClick={handleLogout}
              style={{
                backgroundColor: '#f3f4f6',
                border: '1px solid #d1d5db',
                padding: '0.4rem 0.8rem',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                color: '#374151'
              }}
            >
              تسجيل الخروج
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link
              to="/login"
              style={{
                textDecoration: 'none',
                color: '#dc2626',
                padding: '0.4rem 0.8rem',
                borderRadius: '6px',
                border: '1px solid #dc2626',
                fontSize: '0.85rem'
              }}
            >
              تسجيل الدخول
            </Link>
            <Link
              to="/register-donor"
              style={{
                textDecoration: 'none',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                padding: '0.4rem 0.8rem',
                borderRadius: '6px',
                fontSize: '0.85rem'
              }}
            >
              تسجيل متبرع
            </Link>
            <Link
              to="/register-org"
              style={{
                textDecoration: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                padding: '0.4rem 0.8rem',
                borderRadius: '6px',
                fontSize: '0.85rem'
              }}
            >
              🏥 تسجيل مؤسسة صحية
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};
