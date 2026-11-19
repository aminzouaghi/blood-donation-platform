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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Input, Button, Alert } from '../components/ui';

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
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl bg-surface rounded-3xl border border-border-subtle shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Identity & Mission Panel (Spans 5 cols on desktop, top banner on mobile) */}
        <div className="lg:col-span-5 bg-gradient-to-br from-primary-800 via-primary-900 to-primary-950 text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between relative overflow-hidden">
          {/* Subtle decorative glow circles */}
          <div className="absolute -top-12 -start-12 w-48 h-48 bg-primary-600/20 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -end-16 w-56 h-56 bg-primary-500/15 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand Identity */}
          <div className="relative z-10">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary-600/30 border border-primary-400/30 shadow-inner mb-5">
              <Droplet className="w-7 h-7 text-primary-200 fill-primary-500" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
              شبكة الدم
            </h1>
            <p className="text-primary-100 text-sm font-medium leading-relaxed">
              منصة تنسيق التبرع بالدم بالجزائر (Blood Network)
            </p>
          </div>

          {/* Middle Value Props */}
          <div className="relative z-10 my-8 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <Activity className="w-4 h-4 text-primary-200" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">تنسيق فوري في الطوارئ</h4>
                <p className="text-xs text-primary-200/90 leading-relaxed">
                  تنبيه ذكي ومتدرج جغرافياً يربط المستشفيات بالمراكز والمتبرعين.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4 text-secondary-300" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">اعتماد رسمي موثق</h4>
                <p className="text-xs text-primary-200/90 leading-relaxed">
                  تدقيق معتمد للمنشآت الصحية لحماية المرضى وضمان سلامة البيانات.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <HeartHandshake className="w-4 h-4 text-primary-200" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">مجتمع متبرعين واعد</h4>
                <p className="text-xs text-primary-200/90 leading-relaxed">
                  جاهزية لحظية واستجابة كريمة لإنقاذ الأرواح عبر الـ 58 ولاية.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Human Touch */}
          <div className="relative z-10 pt-4 border-t border-white/15">
            <p className="text-xs text-primary-200 font-medium italic leading-relaxed">
              «قطرة دم واحدة كفيلة بإحياء نفس وإنقاذ حياة»
            </p>
          </div>
        </div>

        {/* Form Panel (Spans 7 cols on desktop) */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-ink mb-1.5">
              تسجيل الدخول
            </h2>
            <p className="text-sm text-ink-muted">
              أدخل بيانات حسابك للمتابعة والوصول إلى المنظومة
            </p>
          </div>

          {error && (
            <Alert variant="danger" className="mb-5">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="login-email"
              type="email"
              label="البريد الإلكتروني"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@bloodnetwork.dz"
              startIcon={<Mail className="w-4 h-4" />}
            />

            <Input
              id="login-password"
              type="password"
              label="كلمة المرور"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              startIcon={<Lock className="w-4 h-4" />}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full mt-2"
              icon={<LogIn className="w-4 h-4" />}
            >
              {isSubmitting ? 'جاري التحقق...' : 'دخول'}
            </Button>
          </form>

          {/* Quick Login Test Profiles (Displayed ONLY in DEV mode) */}
          {import.meta.env.DEV && (
            <div className="mt-8 pt-6 border-t border-border-divider">
              <div className="flex items-center gap-1.5 mb-3">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-xs font-bold text-ink-muted">
                  تجربة سريعة للحسابات النموذجية (Demo Accounts):
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickLogin('admin@bloodnetwork.dz', 'AdminPassword123!')}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle transition-all duration-150 text-start group"
                >
                  <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">المشرف العام</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('manager.cts@bloodnetwork.dz', 'Password123!')}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle transition-all duration-150 text-start group"
                >
                  <Building2 className="w-3.5 h-3.5 text-secondary-700 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">مدير CTS قسنطينة</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('staff.didouche@bloodnetwork.dz', 'Password123!')}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle transition-all duration-150 text-start group"
                >
                  <Stethoscope className="w-3.5 h-3.5 text-info-700 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">طاقم مستشفى ديدوش</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('karim.onegat@example.dz', 'Password123!')}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-app hover:bg-surface-muted text-ink border border-border-subtle transition-all duration-150 text-start group"
                >
                  <Droplet className="w-3.5 h-3.5 text-primary-600 fill-primary-600 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">متبرع كريم (O-)</span>
                </button>
              </div>
            </div>
          )}

          {/* Registration Navigation Links */}
          <div className="mt-8 pt-6 border-t border-border-divider text-center space-y-2 text-sm">
            <div>
              <span className="text-ink-muted">أنت متبرع جديد؟ </span>
              <Link
                to="/register-donor"
                className="text-primary-600 hover:text-primary-700 font-bold transition-colors hover:underline"
              >
                سجّل ملفك الآن
              </Link>
            </div>
            <div>
              <span className="text-ink-muted">تمثل مستشفى أو مركز حقن دم؟ </span>
              <Link
                to="/register-org"
                className="text-secondary-700 hover:text-secondary-800 font-bold transition-colors hover:underline"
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
