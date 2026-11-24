import { type FC } from 'react';
import { Check, Circle } from 'lucide-react';

export interface PasswordRequirementsProps {
  password: string;
}

export const PasswordRequirements: FC<PasswordRequirementsProps> = ({ password }) => {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password) || /[\u0600-\u06FF]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  return (
    <div className="mt-2.5 p-3 rounded-xl bg-app border border-border-subtle space-y-1.5">
      <p className="text-xs font-semibold text-ink-muted mb-1">
        شروط كلمة المرور:
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs">
        <div className="flex items-center gap-1.5">
          {hasMinLength ? (
            <Check className="w-3.5 h-3.5 text-success-700 shrink-0 font-bold" />
          ) : (
            <Circle className="w-3 h-3 text-ink-helper/60 shrink-0" />
          )}
          <span className={hasMinLength ? 'text-success-800 font-semibold' : 'text-ink-helper'}>
            8 أحرف على الأقل
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasLetter ? (
            <Check className="w-3.5 h-3.5 text-success-700 shrink-0 font-bold" />
          ) : (
            <Circle className="w-3 h-3 text-ink-helper/60 shrink-0" />
          )}
          <span className={hasLetter ? 'text-success-800 font-semibold' : 'text-ink-helper'}>
            تحتوي حروفاً
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasNumber ? (
            <Check className="w-3.5 h-3.5 text-success-700 shrink-0 font-bold" />
          ) : (
            <Circle className="w-3 h-3 text-ink-helper/60 shrink-0" />
          )}
          <span className={hasNumber ? 'text-success-800 font-semibold' : 'text-ink-helper'}>
            تحتوي أرقاماً
          </span>
        </div>
      </div>
    </div>
  );
};
