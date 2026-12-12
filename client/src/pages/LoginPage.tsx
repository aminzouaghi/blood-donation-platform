import { useState, type FC, type FormEvent } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Droplet,
  Mail,
  Lock,
  LogIn,
  Crown,
  Building2,
  Stethoscope,
  Sparkles,
  X,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Input, Button, Alert, LegalLinksNotice } from '../components/ui';
import { toArabicError } from '../lib/errors';
import nabdLogo from '../assets/nabd-logo.png';

export const LoginPage: FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [pendingDeletion, setPendingDeletion] = useState<{
    daysRemaining: number;
    permanentDeleteAt?: string;
  } | null>(null);

  const { login, restoreAccount, logoutNotice, clearLogoutNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/dashboard';
  const passwordResetSuccess = Boolean((location.state as any)?.passwordResetSuccess);
  const accountDeletedSuccess = Boolean((location.state as any)?.accountDeletedSuccess);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearLogoutNotice();
    setError(null);
    setPendingDeletion(null);
    setIsSubmitting(true);

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      if (err?.code === 'ACCOUNT_PENDING_DELETION') {
        setPendingDeletion({
          daysRemaining: err?.details?.daysRemaining ?? 30,
          permanentDeleteAt: err?.details?.permanentDeleteAt,
        });
      } else {
        setError(toArabicError(err, 'فشل تسجيل الدخول. تحقق من البريد أو كلمة المرور.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRestoreAccount = async () => {
    setError(null);
    setIsRestoring(true);
    try {
      await restoreAccount(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setPendingDeletion(null);
      setError(toArabicError(err, 'تعذر استعادة الحساب. يرجى المحاولة لاحقاً.'));
    } finally {
      setIsRestoring(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    clearLogoutNotice();
    setError(null);
    setPendingDeletion(null);
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center py-4 px-3 sm:py-6 sm:px-4">
      <div className="w-full max-w-[780px] bg-surface rounded-2xl border border-border-subtle/80 shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-[240px_1fr]">
        {/* Identity & Mission Panel */}
        <div className="relative overflow-hidden bg-primary-800 text-white p-4 sm:p-5 flex flex-col justify-center lg:gap-4">
          {/* Decorative concentric circular rings (bottom-left in RTL) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 280"
            fill="none"
            className="hidden lg:block pointer-events-none select-none absolute bottom-0 end-0 w-40 h-40 text-white/10"
          >
            <circle cx="30" cy="250" r="130" stroke="currentColor" strokeWidth="1.25" />
            <circle cx="30" cy="250" r="205" stroke="currentColor" strokeWidth="1.25" />
          </svg>

          {/* Brand Identity Header */}
          <div className="relative z-10 flex items-center gap-2.5 lg:flex-col lg:items-start lg:gap-1.5">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center justify-center rounded-lg bg-white px-2 py-1 border border-white/20 shrink-0">
                <img
                  src={nabdLogo}
                  alt="نبض"
                  className="h-5 sm:h-6 w-auto object-contain"
                />
              </div>
              <h1 className="hidden lg:block text-xl lg:text-2xl font-extrabold tracking-tight text-white leading-tight text-balance">
                نبض
              </h1>
            </div>
            <p className="text-xs text-primary-100 font-normal leading-relaxed text-balance">
              منصة تنسيق التبرع بالدم بالجزائر
            </p>
          </div>

          {/* Middle Inner Card: Lighter burgundy surface (primary-700) */}
          <div className="hidden lg:block relative z-10 rounded-xl bg-primary-700 border border-white/10 p-3">
            <p className="text-xs font-bold text-white leading-relaxed text-balance mb-1">
              «قطرة دم واحدة كفيلة بإحياء نفس وإنقاذ حياة»
            </p>
            <p className="text-[11px] text-primary-100 font-normal leading-relaxed text-balance">
              تنسيق موثوق ولحظي لإنقاذ الأرواح في 58 ولاية.
            </p>
          </div>

          {/* Bottom Value Props: Clean numbered list (01, 02, 03) without boxed icons */}
          <div className="hidden lg:flex lg:flex-col space-y-2.5 relative z-10">
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold text-primary-200 tabular-nums shrink-0">01</span>
              <div>
                <h4 className="text-xs font-bold text-white mb-0.5 text-balance">ربط وتنسيق موثوق</h4>
                <p className="text-[11px] text-primary-100/90 font-normal leading-relaxed text-balance">
                  شبكة وطنية تربط المنشآت الصحية بالمشرفين والمتبرعين.
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold text-primary-200 tabular-nums shrink-0">02</span>
              <div>
                <h4 className="text-xs font-bold text-white mb-0.5 text-balance">اعتماد رسمي موثق</h4>
                <p className="text-[11px] text-primary-100/90 font-normal leading-relaxed text-balance">
                  تدقيق معتمد للمنشآت الصحية لحماية المرضى وضمان سلامة البيانات.
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold text-primary-200 tabular-nums shrink-0">03</span>
              <div>
                <h4 className="text-xs font-bold text-white mb-0.5 text-balance">مجتمع متبرعين واعد</h4>
                <p className="text-[11px] text-primary-100/90 font-normal leading-relaxed text-balance">
                  جاهزية لحظية واستجابة كريمة لإنقاذ الأرواح في كافة الولايات.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Form Panel: Left side in RTL on desktop, flush with the side panel */}
        <div className="p-5 sm:p-6 flex flex-col justify-center">
          <div className="mb-4">
            <h2 className="text-xl sm:text-2xl font-bold text-ink mb-1">
              تسجيل الدخول
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              أدخل بيانات حسابك للمتابعة والوصول إلى المنظومة
            </p>
          </div>

          {/* Forced Logout Notice (from AuthContext: ORG_ARCHIVED or SESSION_EXPIRED) */}
          {logoutNotice && (
            <Alert
              variant={logoutNotice.reason === 'ORG_ARCHIVED' ? 'danger' : 'info'}
              role={logoutNotice.reason === 'ORG_ARCHIVED' ? 'alert' : 'status'}
              className="mb-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span>{logoutNotice.message}</span>
                <button
                  type="button"
                  onClick={clearLogoutNotice}
                  aria-label="إغلاق التنبيه"
                  className="p-1 rounded-lg hover:bg-black/5 transition-colors shrink-0 text-current opacity-70 hover:opacity-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </Alert>
          )}

          {passwordResetSuccess && (
            <Alert variant="success" role="status" className="mb-4">
              تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.
            </Alert>
          )}

          {accountDeletedSuccess && (
            <Alert variant="info" role="status" className="mb-4">
              تم جدولة حذف حسابك. يمكنك استعادته خلال 30 يوماً بتسجيل الدخول هنا بنفس البريد وكلمة المرور.
            </Alert>
          )}

          {pendingDeletion && (
            <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5 text-xs text-amber-950">
              <p className="font-bold">هذا الحساب مجدول للحذف النهائي</p>
              <p className="leading-relaxed">
                متبقي <strong>{pendingDeletion.daysRemaining}</strong> يوماً قبل حذف الحساب
                نهائياً من قاعدة البيانات. هل تريد استعادة حسابك والعودة للمنصة الآن؟
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={isRestoring}
                onClick={handleRestoreAccount}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                className="w-full"
              >
                {isRestoring ? 'جاري استعادة الحساب...' : 'استعادة الحساب والدخول'}
              </Button>
            </div>
          )}

          {error && (
            <Alert variant="danger" role="alert" className="mb-6">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="login-email"
              type="email"
              name="email"
              autoComplete="username"
              dir="ltr"
              label="البريد الإلكتروني"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@bloodnetwork.dz"
              startIcon={<Mail className="w-4 h-4" />}
              className="min-h-[42px]"
            />

            <div>
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                dir="ltr"
                label="كلمة المرور"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                startIcon={<Lock className="w-4 h-4" />}
                className="min-h-[42px]"
                endIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <div className="mt-2 flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline transition-colors"
                >
                  نسيت كلمة المرور؟
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              className="w-full min-h-[42px] shadow-none"
              icon={<LogIn className="w-4 h-4" />}
            >
              {isSubmitting ? 'جاري التحقق...' : 'دخول'}
            </Button>
          </form>

          {/* Quick Login Test Profiles (Displayed in DEV mode or when VITE_SHOW_DEMO_ACCOUNTS=true) */}
          {(import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true') && (
            <div className="mt-4 pt-4 border-t border-border-divider">
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-ink-helper shrink-0" />
                <p className="text-xs font-semibold text-ink-muted">
                  تجربة سريعة للحسابات النموذجية (Demo Accounts):
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickLogin('admin@bloodnetwork.dz', 'AdminPassword123!')}
                  className="min-h-[38px] flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-surface hover:bg-app text-ink border border-border-subtle hover:border-slate-300 transition-colors duration-150 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/20"
                >
                  <Crown className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="truncate">المشرف العام</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('manager.cts@bloodnetwork.dz', 'Password123!')}
                  className="min-h-[38px] flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-surface hover:bg-app text-ink border border-border-subtle hover:border-slate-300 transition-colors duration-150 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/20"
                >
                  <Building2 className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="truncate">مدير CTS قسنطينة</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('staff.didouche@bloodnetwork.dz', 'Password123!')}
                  className="min-h-[38px] flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-surface hover:bg-app text-ink border border-border-subtle hover:border-slate-300 transition-colors duration-150 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/20"
                >
                  <Stethoscope className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="truncate">طاقم مستشفى ديدوش</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('aminzouaghi52@gmail.com', 'user1234')}
                  className="min-h-[38px] flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-surface hover:bg-app text-ink border border-border-subtle hover:border-slate-300 transition-colors duration-150 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/20"
                >
                  <Droplet className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="truncate">متبرع</span>
                </button>
              </div>
            </div>
          )}

          {/* Registration Navigation Links */}
          <div className="mt-4 pt-4 border-t border-border-divider text-center space-y-2 text-xs">
            <div>
              <span className="text-ink-muted">أنت متبرع جديد؟ </span>
              <Link
                to="/register-donor"
                className="text-primary-600 hover:text-primary-700 font-bold transition-colors hover:underline ms-1"
              >
                سجّل ملفك الآن
              </Link>
            </div>
            <div>
              <span className="text-ink-muted">تمثل مستشفى أو مركز حقن دم؟ </span>
              <Link
                to="/register-org"
                className="text-secondary-700 hover:text-secondary-800 font-bold transition-colors hover:underline ms-1"
              >
                تسجيل مؤسسة صحية
              </Link>
            </div>
            <div className="pt-2">
              <LegalLinksNotice mode="login" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
