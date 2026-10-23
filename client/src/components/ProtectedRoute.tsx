import { type FC, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Role } from '../types/auth';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: Role[];
}

export const ProtectedRoute: FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'system-ui' }}>
        <p>جاري تحميل البيانات والتحقق من الجلسة...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div style={{ padding: '2rem', direction: 'rtl', textAlign: 'center', fontFamily: 'system-ui' }}>
        <h2 style={{ color: '#dc2626' }}>غير مصرح لك بالوصول (403 Forbidden)</h2>
        <p>حسابك لا يمتلك الصلاحيات المطلوبة لعرض هذه الصفحة.</p>
        <p>نوع حسابك الحالي: <strong>{user.role}</strong></p>
      </div>
    );
  }

  return <>{children}</>;
};
