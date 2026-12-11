import { useState, type FC, type FormEvent } from 'react';
import { Check, Eye, EyeOff, KeyRound, Lock, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { toArabicError } from '../../lib/errors';
import { Alert, Button, Card, Input } from '../ui';

interface ChangePasswordSectionProps {
  variant?: 'card' | 'embedded';
}

export const ChangePasswordSection: FC<ChangePasswordSectionProps> = ({
  variant = 'card',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const hasMinLen = newPassword.length >= 8;
    const hasLetter = /[A-Za-z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);

    if (!hasMinLen || !hasLetter || !hasNumber) {
      setError('يجب أن تحتوي كلمة المرور الجديدة على 8 أحرف على الأقل وتتضمن حروفاً وأرقاماً.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور الجديدتان غير متطابقتين.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch<{ message: string }>('/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      setSuccessMsg('تم تغيير كلمة المرور بنجاح.');
      resetForm();
      setIsOpen(false);
    } catch (err: any) {
      setError(toArabicError(err, 'تعذر تغيير كلمة المرور. تحقق من كلمة المرور الحالية.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const content = (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-app flex items-center justify-center text-ink-muted shrink-0 border border-border-subtle">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-ink">أمان الحساب وكلمة المرور</h4>
            <p className="text-xs text-ink-muted">
              حدّث كلمة مرورك الحالية للحفاظ على أمان حسابك.
            </p>
          </div>
        </div>

        {!isOpen && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSuccessMsg(null);
              setError(null);
              setIsOpen(true);
            }}
            className="shrink-0"
            icon={<KeyRound className="w-3.5 h-3.5" />}
          >
            تغيير كلمة المرور
          </Button>
        )}
      </div>

      {successMsg && (
        <Alert variant="success" role="status">
          {successMsg}
        </Alert>
      )}

      {isOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl bg-app border border-border-subtle space-y-3.5"
        >
          {error && (
            <Alert variant="danger" role="alert">
              {error}
            </Alert>
          )}

          <Input
            id={`current-password-${variant}`}
            type={showCurrent ? 'text' : 'password'}
            dir="ltr"
            label="كلمة المرور الحالية"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
            startIcon={<Lock className="w-4 h-4" />}
            endIcon={
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id={`new-password-${variant}`}
              type={showNew ? 'text' : 'password'}
              dir="ltr"
              label="كلمة المرور الجديدة"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              helperText="8 أحرف على الأقل مع حروف وأرقام"
              startIcon={<Lock className="w-4 h-4" />}
              endIcon={
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <Input
              id={`confirm-new-password-${variant}`}
              type={showNew ? 'text' : 'password'}
              dir="ltr"
              label="تأكيد كلمة المرور الجديدة"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              startIcon={<Lock className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => {
                resetForm();
                setIsOpen(false);
              }}
              icon={<X className="w-3.5 h-3.5" />}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              icon={<Check className="w-3.5 h-3.5" />}
            >
              {isSubmitting ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );

  if (variant === 'embedded') {
    return <div className="pt-4 border-t border-border-divider">{content}</div>;
  }

  return (
    <Card className="p-5 sm:p-6 bg-surface border-border-subtle shadow-card rounded-2xl">
      {content}
    </Card>
  );
};
