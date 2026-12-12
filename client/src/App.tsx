import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DonorRegisterPage } from './pages/DonorRegisterPage';
import { OrgRegisterPage } from './pages/OrgRegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { LegalPage } from './pages/LegalPage';
import { ProtectedRoute } from './components/ProtectedRoute';

const ROUTE_META: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'نبض | منصة تنسيق التبرع بالدم بالجزائر',
    description:
      'منصة نبض لتنسيق التبرع بالدم في الجزائر عبر 58 ولاية — ربط المستشفيات ومراكز حقن الدم (CTS) بالمتبرعين.',
  },
  '/login': {
    title: 'تسجيل الدخول | نبض',
    description: 'سجّل الدخول إلى منصة نبض للوصول إلى لوحة المتبرع أو المؤسسة الصحية.',
  },
  '/register-donor': {
    title: 'تسجيل متبرع جديد | نبض',
    description: 'انضم كمتبرع بالدم في شبكة نبض عبر ولايات الجزائر الـ 58 وساهم في إنقاذ الأرواح.',
  },
  '/register-org': {
    title: 'تسجيل مؤسسة صحية | نبض',
    description: 'سجّل مستشفى أو مركز حقن دم (CTS) في منصة نبض لإدارة المخزون وطلبات الدم.',
  },
  '/forgot-password': {
    title: 'استعادة كلمة المرور | نبض',
    description: 'استعد كلمة مرور حسابك في منصة نبض عبر رمز التحقق البريدي.',
  },
  '/dashboard': {
    title: 'لوحة التحكم | نبض',
    description: 'لوحة التحكم وإدارة التنبيهات وطلبات ومخزون الدم في منصة نبض.',
  },
  '/privacy-policy': {
    title: 'سياسة الخصوصية | نبض',
    description: 'سياسة الخصوصية وحماية بيانات المتبرعين والمؤسسات في منصة نبض.',
  },
  '/terms-of-service': {
    title: 'شروط الاستخدام | نبض',
    description: 'الشروط والأحكام المنظمة لاستخدام منصة نبض لتنسيق التبرع بالدم.',
  },
  '/cookie-policy': {
    title: 'سياسة ملفات الارتباط | نبض',
    description: 'توضيح استخدام التخزين المحلي وعدم استخدام ملفات تتبع في منصة نبض.',
  },
};

function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = ROUTE_META[pathname] ?? ROUTE_META['/'];
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', meta.description);
    }
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteMeta />
        <div className="min-h-screen bg-app text-ink font-sans">
          <Navbar />
          <main className="pb-12">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/register-donor" element={<DonorRegisterPage />} />
              <Route path="/register-org" element={<OrgRegisterPage />} />
              <Route path="/privacy-policy" element={<LegalPage type="privacy" />} />
              <Route path="/terms-of-service" element={<LegalPage type="terms" />} />
              <Route path="/cookie-policy" element={<LegalPage type="cookies" />} />

              {/* Protected Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
