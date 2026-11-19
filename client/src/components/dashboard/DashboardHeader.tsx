import type { FC } from 'react';
import type { User } from '../../types/auth';

interface DashboardHeaderProps {
  user: User;
}

export const DashboardHeader: FC<DashboardHeaderProps> = ({ user }) => {
  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        padding: '1.5rem',
        marginBottom: '1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
      }}
    >
      <div>
        <h1 style={{ fontSize: '1.4rem', margin: 0, color: '#111827' }}>
          مرحباً بك، {user.email}
        </h1>
        <p style={{ color: '#6b7280', margin: '0.35rem 0 0 0', fontSize: '0.9rem' }}>
          منصة شبكة الدم (Blood Network) - الخطوة 3: تسجيل وتوثيق المؤسسات الصحية وإدارة الطاقم
        </p>
      </div>
      <span
        style={{
          backgroundColor: '#fee2e2',
          color: '#991b1b',
          padding: '0.4rem 0.8rem',
          borderRadius: '9999px',
          fontWeight: 600,
          fontSize: '0.875rem',
        }}
      >
        {user.role}
      </span>
    </div>
  );
};
