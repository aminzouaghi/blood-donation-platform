import type { FC } from 'react';
import { Link } from 'react-router-dom';

interface LegalLinksNoticeProps {
  mode?: 'register' | 'login';
  accent?: 'primary' | 'secondary';
}

export const LegalLinksNotice: FC<LegalLinksNoticeProps> = ({
  mode = 'register',
  accent = 'primary',
}) => {
  const linkClass =
    accent === 'secondary'
      ? 'text-secondary-700 hover:text-secondary-800 font-semibold hover:underline'
      : 'text-primary-600 hover:text-primary-700 font-semibold hover:underline';

  if (mode === 'login') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-ink-helper">
        <Link to="/privacy-policy" className="hover:text-ink hover:underline">
          سياسة الخصوصية
        </Link>
        <span>·</span>
        <Link to="/terms-of-service" className="hover:text-ink hover:underline">
          شروط الاستخدام
        </Link>
        <span>·</span>
        <Link to="/cookie-policy" className="hover:text-ink hover:underline">
          ملفات الارتباط
        </Link>
      </div>
    );
  }

  return (
    <p className="text-[11px] sm:text-xs text-ink-muted leading-relaxed text-center">
      بإنشاء حساب، فإنك توافق على{' '}
      <Link to="/terms-of-service" className={linkClass}>
        شروط الاستخدام
      </Link>
      ، و
      <Link to="/privacy-policy" className={linkClass}>
        سياسة الخصوصية
      </Link>
      ، و
      <Link to="/cookie-policy" className={linkClass}>
        سياسة ملفات الارتباط
      </Link>
      .
    </p>
  );
};
