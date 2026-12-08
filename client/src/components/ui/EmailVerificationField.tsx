import { useState, useEffect, type FC } from 'react';
import { Mail, KeyRound, Send, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { toArabicError } from '../../lib/errors';
import { Button } from './Button';
import { Input } from './Input';

interface SendCodeResponse {
  message: string;
  expiresInMinutes: number;
  resendAfterSeconds: number;
  previewCode?: string;
}

interface EmailVerificationFieldProps {
  id?: string;
  email: string;
  onEmailChange: (value: string) => void;
  verificationCode: string;
  onVerificationCodeChange: (value: string) => void;
  purpose: 'REGISTER_DONOR' | 'REGISTER_ORG';
  label?: string;
  placeholder?: string;
  helperText?: string;
  variant?: 'primary' | 'secondary';
  onError?: (message: string | null) => void;
}

export const EmailVerificationField: FC<EmailVerificationFieldProps> = ({
  id = 'register-email',
  email,
  onEmailChange,
  verificationCode,
  onVerificationCodeChange,
  purpose,
  label = 'البريد الإلكتروني',
  placeholder = 'example@domain.dz',
  helperText,
  variant = 'primary',
  onError,
}) => {
  const [isSending, setIsSending] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [previewCode, setPreviewCode] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleEmailChange = (value: string) => {
    onEmailChange(value);
    if (codeSent) {
      setCodeSent(false);
      setPreviewCode(null);
      onVerificationCodeChange('');
    }
  };

  const handleSendCode = async () => {
    onError?.(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      onError?.('يرجى إدخال بريد إلكتروني صحيح أولاً لإرسال رمز التحقق.');
      return;
    }

    setIsSending(true);
    try {
      const res = await apiFetch<SendCodeResponse>('/auth/send-registration-code', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail, purpose }),
      });

      setCodeSent(true);
      setCooldown(res.resendAfterSeconds || 60);
      setPreviewCode(res.previewCode || null);
    } catch (err: any) {
      if (typeof err?.retryAfterSeconds === 'number' && err.retryAfterSeconds > 0) {
        setCooldown(err.retryAfterSeconds);
      }
      onError?.(toArabicError(err, 'تعذر إرسال رمز التحقق. يرجى المحاولة مجدداً.'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
        <div className="flex-1">
          <Input
            id={id}
            type="email"
            name="email"
            label={label}
            autoComplete="email"
            dir="ltr"
            required
            value={email}
            onChange={(e) => handleEmailChange(e.target.value)}
            placeholder={placeholder}
            startIcon={<Mail className="w-4 h-4" />}
          />
        </div>

        <Button
          type="button"
          variant={variant === 'secondary' ? 'outline' : 'outline'}
          size="md"
          isLoading={isSending}
          disabled={isSending || cooldown > 0}
          onClick={handleSendCode}
          icon={<Send className="w-4 h-4" />}
          className="min-h-[44px] shrink-0 whitespace-nowrap"
        >
          {cooldown > 0
            ? `إعادة الإرسال (${cooldown}ث)`
            : codeSent
              ? 'إعادة إرسال الرمز'
              : 'إرسال رمز التحقق'}
        </Button>
      </div>

      {helperText && !codeSent && (
        <p className="text-xs text-ink-muted leading-relaxed">{helperText}</p>
      )}

      {codeSent && (
        <div className="p-3.5 rounded-2xl bg-app border border-border-subtle space-y-3">
          <div className="flex items-start gap-2 text-xs text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              تم إرسال رمز تحقق مكون من 6 أرقام إلى بريدك الإلكتروني. يرجى إدخاله لإتمام التسجيل (صالح لمدة 15 دقيقة).
            </span>
          </div>

          {previewCode && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              وضع التطوير (SMTP غير مفعّل): رمز التحقق هو{' '}
              <strong dir="ltr" className="font-mono tracking-wider">
                {previewCode}
              </strong>
            </div>
          )}

          <Input
            id={`${id}-otp`}
            type="text"
            inputMode="numeric"
            maxLength={6}
            dir="ltr"
            required
            label="رمز التحقق (6 أرقام)"
            value={verificationCode}
            onChange={(e) =>
              onVerificationCodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="123456"
            startIcon={<KeyRound className="w-4 h-4" />}
            className="tracking-[0.35em] font-mono font-bold text-center"
          />
        </div>
      )}
    </div>
  );
};
