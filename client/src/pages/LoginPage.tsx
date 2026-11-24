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
  ShieldCheck,
  Activity,
  HeartHandshake,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Input, Button, Alert } from '../components/ui';
import { toArabicError } from '../lib/errors';

export const LoginPage: FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, logoutNotice, clearLogoutNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearLogoutNotice();
    setError(null);
    setIsSubmitting(true);

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(toArabicError(err, 'فشل تسجيل الدخول. تحقق من البريد أو كلمة المرور.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    clearLogoutNotice();
    setError(null);
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center py-4 px-3 sm:py-6 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl bg-surface rounded-3xl border border-border-subtle shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Identity & Mission Panel:
            - Mobile (< lg): Compact top banner (height < 120px) showing only brand & brief tagline.
            - Desktop (>= lg): Full side panel with deep gradient, features, and bottom quote.
            - Background: Deep, rich dark gradient from top to bottom with zero light wash-out.
        */}
        <div className="lg:col-span-5 bg-gradient-to-b from-[#730D23] via-[#4C0519] to-[#2B030D] text-white p-4 sm:p-6 lg:p-10 flex flex-col justify-between">
          {/* Brand Identity Header:
              - Flex row on mobile for compact vertical space (< 80px).
              - Stacked column on desktop (lg:block).
          */}
          <div className="flex items-center gap-3.5 lg:block">
            <div className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl bg-white/10 border border-white/20 shrink-0 lg:mb-5 shadow-sm">
              <Droplet className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 text-white fill-white/80" />
            </div>
            <div>
              <h1 className="hidden lg:block text-2xl lg:text-3xl font-extrabold tracking-tight text-white mb-2 text-balance">
                شبكة الدم
              </h1>
              <p className="text-xs sm:text-sm text-[#FFF1F2] font-medium leading-tight lg:leading-relaxed text-balance">
                منصة تنسيق التبرع بالدم بالجزائر
              </p>
            </div>
          </div>

          {/* Middle Value Props: Hidden on mobile (< lg), visible on desktop */}
          <div className="hidden lg:flex lg:flex-col lg:space-y-5 lg:my-8">
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 border border-white/15">
                <Activity className="w-4 h-4 text-[#FFE4E6]" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white mb-0.5 text-balance">تنسيق فوري في الطوارئ</h4>
                <p className="text-xs text-[#FFE4E6] leading-relaxed text-balance">
                  تنبيه ذكي ومتدرج جغرافياً يربط المستشفيات بالمراكز والمتبرعين.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 border border-white/15">
                <ShieldCheck className="w-4 h-4 text-[#99F6E4]" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white mb-0.5 text-balance">اعتماد رسمي موثق</h4>
                <p className="text-xs text-[#FFE4E6] leading-relaxed text-balance">
                  تدقيق معتمد للمنشآت الصحية لحماية المرضى وضمان سلامة البيانات.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 border border-white/15">
                <HeartHandshake className="w-4 h-4 text-[#FFE4E6]" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white mb-0.5 text-balance">مجتمع متبرعين واعد</h4>
                <p className="text-xs text-[#FFE4E6] leading-relaxed text-balance">
                  جاهزية لحظية واستجابة كريمة لإنقاذ الأرواح في كافة الولايات.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Human Touch Quote: Hidden on mobile (< lg), visible on desktop */}
          <div className="hidden lg:block lg:pt-5 lg:border-t lg:border-white/20">
            <p className="text-sm text-white font-semibold leading-relaxed text-balance mb-1">
              «قطرة دم واحدة كفيلة بإحياء نفس وإنقاذ حياة»
            </p>
            <p className="text-xs text-[#FFF1F2] leading-relaxed text-balance">
              تنسيق موثوق ولحظي لإنقاذ الأرواح في 58 ولاية.
            </p>
          </div>
        </div>

        {/* Form Panel: Spans 7 cols on desktop, full width on mobile */}
        <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-5 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-ink mb-1">
              تسجيل الدخول
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted">
              أدخل بيانات حسابك للمتابعة والوصول إلى المنظومة
            </p>
          </div>

          {/* Forced Logout Notice (from AuthContext: ORG_ARCHIVED or SESSION_EXPIRED) */}
          {logoutNotice && (
            <Alert
              variant={logoutNotice.reason === 'ORG_ARCHIVED' ? 'danger' : 'info'}
              role={logoutNotice.reason === 'ORG_ARCHIVED' ? 'alert' : 'status'}
              className="mb-5"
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

          {error && (
            <Alert variant="danger" role="alert" className="mb-5">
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
            />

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

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full mt-2 min-h-[44px]"
              icon={<LogIn className="w-4 h-4" />}
            >
              {isSubmitting ? 'جاري التحقق...' : 'دخول'}
            </Button>
          </form>

          {/* Quick Login Test Profiles (Displayed ONLY in DEV mode) */}
          {import.meta.env.DEV && (
            <div className="mt-6 pt-5 sm:mt-8 sm:pt-6 border-t border-border-divider">
              <div className="flex items-center gap-1.5 mb-3">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-xs font-bold text-ink-muted">
                  تجربة سريعة للحسابات النموذجية (Demo Accounts):
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleQuickLogin('admin@bloodnetwork.dz', 'AdminPassword123!')}
                  className="min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle hover:border-primary-200 transition-all duration-150 text-start group active:scale-[0.99]"
                >
                  <Crown className="w-4 h-4 text-amber-600 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">المشرف العام</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('manager.cts@bloodnetwork.dz', 'Password123!')}
                  className="min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle hover:border-primary-200 transition-all duration-150 text-start group active:scale-[0.99]"
                >
                  <Building2 className="w-4 h-4 text-secondary-700 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">مدير CTS قسنطينة</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('staff.didouche@bloodnetwork.dz', 'Password123!')}
                  className="min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle hover:border-primary-200 transition-all duration-150 text-start group active:scale-[0.99]"
                >
                  <Stethoscope className="w-4 h-4 text-info-700 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">طاقم مستشفى ديدوش</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('karim.onegat@example.dz', 'Password123!')}
                  className="min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle hover:border-primary-200 transition-all duration-150 text-start group active:scale-[0.99]"
                >
                  <Droplet className="w-4 h-4 text-primary-600 fill-primary-600 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">متبرع كريم (<bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>O-</bdi>)</span>
                </button>
              </div>
            </div>
          )}

          {/* Registration Navigation Links */}
          <div className="mt-6 pt-5 sm:mt-8 sm:pt-6 border-t border-border-divider text-center space-y-2 text-xs sm:text-sm">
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
          </div>
        </div>
      </div>
    </div>
  );
};
