import { useState, useEffect, type FC, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Send,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { toArabicError } from '../lib/errors';
import { Alert, Button, Input, PasswordRequirements } from '../components/ui';
import nabdLogo from '../assets/nabd-logo.png';

type Step = 'email' | 'code' | 'reset' | 'done';

interface ForgotPasswordResponse {
  message: string;
  previewCode?: string;
}

export const ForgotPasswordPage: FC = () => {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendCode = async () => {
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch<ForgotPasswordResponse>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail }),
      });
      setPreviewCode(res.previewCode || null);
      setCooldown(60);
      setStep('code');
    } catch (err: any) {
      if (typeof err?.retryAfterSeconds === 'number' && err.retryAfterSeconds > 0) {
        setCooldown(err.retryAfterSeconds);
      }
      setError(toArabicError(err, 'تعذر إرسال رمز الاستعادة. يرجى المحاولة مجدداً.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestCodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await sendCode();
  };

  const handleVerifyCodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^\d{6}$/.test(code.trim())) {
      setError('يرجى إدخال رمز التحقق المكون من 6 أرقام.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch<{ valid: boolean }>('/auth/verify-reset-code', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
        }),
      });
      setStep('reset');
    } catch (err: any) {
      setError(toArabicError(err, 'رمز التحقق غير صحيح أو انتهت صلاحيته.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const hasMinLength = newPassword.length >= 8;
    const hasLetter = /[a-zA-Z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);

    if (!hasMinLength || !hasLetter || !hasNumber) {
      setError('يرجى استيفاء شروط كلمة المرور الجديدة (8 أحرف على الأقل تحتوي حروفاً وأرقاماً).');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword,
        }),
      });
      setStep('done');
    } catch (err: any) {
      setError(toArabicError(err, 'تعذر تغيير كلمة المرور. يرجى المحاولة مجدداً.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center py-6 px-3 sm:py-8 sm:px-6 lg:px-8">
      <div className="w-full max-w-xl bg-surface rounded-3xl border border-border-subtle/80 shadow-card p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="inline-flex items-center justify-center rounded-xl bg-app px-2.5 py-1.5 border border-border-subtle">
            <img src={nabdLogo} alt="نبض" className="h-7 w-auto object-contain" />
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-ink-muted hover:text-ink transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            العودة لتسجيل الدخول
          </Link>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-2">
            استعادة كلمة المرور
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            {step === 'email' && 'أدخل بريدك الإلكتروني المسجل وسنرسل لك رمز تحقق لإعادة تعيين كلمة المرور.'}
            {step === 'code' && 'أدخل رمز التحقق المكون من 6 أرقام الذي تم إرساله إلى بريدك الإلكتروني.'}
            {step === 'reset' && 'أدخل كلمة المرور الجديدة لحسابك وتأكيدها.'}
            {step === 'done' && 'تم تحديث كلمة المرور بنجاح.'}
          </p>
        </div>

        {error && (
          <Alert variant="danger" role="alert" className="mb-6">
            {error}
          </Alert>
        )}

        {step === 'email' && (
          <form onSubmit={handleRequestCodeSubmit} className="space-y-5">
            <Input
              id="forgot-email"
              type="email"
              name="email"
              autoComplete="email"
              dir="ltr"
              label="البريد الإلكتروني"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@bloodnetwork.dz"
              startIcon={<Mail className="w-4 h-4" />}
              className="min-h-[48px]"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full min-h-[48px] shadow-none"
              icon={<Send className="w-4 h-4" />}
            >
              {isSubmitting ? 'جاري إرسال الرمز...' : 'إرسال رمز الاستعادة'}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleVerifyCodeSubmit} className="space-y-5">
            <div className="p-3.5 rounded-2xl bg-app border border-border-subtle text-xs text-ink-muted space-y-2">
              <p>
                إذا كان البريد <strong dir="ltr">{email.trim()}</strong> مسجلاً لدينا، فقد تم إرسال رمز التحقق إليه (صالح لمدة 15 دقيقة).
              </p>
              {previewCode && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                  وضع التطوير (SMTP غير مفعّل): رمز الاستعادة هو{' '}
                  <strong dir="ltr" className="font-mono tracking-wider">
                    {previewCode}
                  </strong>
                </div>
              )}
            </div>

            <Input
              id="reset-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              dir="ltr"
              required
              label="رمز التحقق (6 أرقام)"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              startIcon={<KeyRound className="w-4 h-4" />}
              className="min-h-[48px] tracking-[0.35em] font-mono font-bold text-center"
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                className="flex-1 min-h-[48px] shadow-none"
                icon={<ShieldCheck className="w-4 h-4" />}
              >
                {isSubmitting ? 'جاري التحقق...' : 'التحقق من الرمز'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isSubmitting || cooldown > 0}
                onClick={sendCode}
                className="min-h-[48px]"
              >
                {cooldown > 0 ? `إعادة الإرسال (${cooldown}ث)` : 'إعادة إرسال الرمز'}
              </Button>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCode('');
                  setStep('email');
                }}
                className="text-xs font-semibold text-ink-muted hover:text-ink underline"
              >
                تغيير البريد الإلكتروني
              </button>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-5">
            <div>
              <Input
                id="new-password"
                type={showNewPassword ? 'text' : 'password'}
                name="newPassword"
                autoComplete="new-password"
                dir="ltr"
                required
                label="كلمة المرور الجديدة"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                startIcon={<Lock className="w-4 h-4" />}
                className="min-h-[48px]"
                endIcon={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <PasswordRequirements password={newPassword} />
            </div>

            <Input
              id="confirm-new-password"
              type={showConfirmPassword ? 'text' : 'password'}
              name="confirmPassword"
              autoComplete="new-password"
              dir="ltr"
              required
              label="تأكيد كلمة المرور الجديدة"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              startIcon={<Lock className="w-4 h-4" />}
              className="min-h-[48px]"
              endIcon={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full min-h-[48px] shadow-none"
              icon={<ShieldCheck className="w-4 h-4" />}
            >
              {isSubmitting ? 'جاري حفظ كلمة المرور...' : 'حفظ كلمة المرور الجديدة'}
            </Button>
          </form>
        )}

        {step === 'done' && (
          <div className="space-y-5 text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <p className="text-sm text-ink font-medium">
              تمت إعادة تعيين كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول باستخدام كلمة المرور الجديدة.
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full min-h-[48px] shadow-none"
              onClick={() => navigate('/login', { state: { passwordResetSuccess: true } })}
            >
              الانتقال إلى تسجيل الدخول
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
