import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, AlertTriangle, Info } from 'lucide-react';

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'danger' | 'success' | 'warning' | 'info';
  title?: string;
  icon?: ReactNode;
}

export const Alert = forwardRef<HTMLDivElement, AlertProps>(
  ({ variant = 'danger', title, icon, className = '', children, ...props }, ref) => {
    const config = {
      danger: {
        container: 'bg-danger-50 border-danger-200 text-danger-700',
        defaultIcon: <AlertCircle className="w-5 h-5 text-danger-500 shrink-0 mt-0.5" />,
      },
      success: {
        container: 'bg-success-50 border-success-200 text-success-700',
        defaultIcon: <CheckCircle2 className="w-5 h-5 text-success-500 shrink-0 mt-0.5" />,
      },
      warning: {
        container: 'bg-warning-50 border-warning-200 text-warning-800',
        defaultIcon: <AlertTriangle className="w-5 h-5 text-warning-500 shrink-0 mt-0.5" />,
      },
      info: {
        container: 'bg-info-50 border-info-200 text-info-700',
        defaultIcon: <Info className="w-5 h-5 text-info-500 shrink-0 mt-0.5" />,
      },
    };

    const current = config[variant];

    return (
      <div
        ref={ref}
        role="alert"
        className={`w-full p-4 rounded-xl border flex items-start gap-3 transition-all ${current.container} ${className}`}
        {...props}
      >
        {icon !== undefined ? icon : current.defaultIcon}
        <div className="flex-1 text-sm leading-relaxed">
          {title && <h5 className="font-bold mb-1 leading-snug">{title}</h5>}
          <div>{children}</div>
        </div>
      </div>
    );
  }
);

Alert.displayName = 'Alert';
