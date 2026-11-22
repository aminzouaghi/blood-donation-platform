import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'primary'
    | 'primary-soft'
    | 'secondary'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'outline'
    | 'neutral'
    | 'blood';
  size?: 'sm' | 'md' | 'lg';
  dot?: boolean;
  icon?: ReactNode;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = 'primary-soft',
      size = 'md',
      dot = false,
      icon,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const variantStyles: Record<NonNullable<BadgeProps['variant']>, { container: string; dotColor?: string }> = {
      primary: {
        container: 'bg-primary-600 text-white font-bold shadow-sm',
      },
      'primary-soft': {
        container: 'bg-primary-50 text-primary-700 border border-primary-100 font-semibold',
      },
      blood: {
        container: 'bg-primary-600 text-white font-black tracking-wider shadow-sm ring-2 ring-primary-100',
      },
      secondary: {
        container: 'bg-secondary-50 text-secondary-700 border border-secondary-100 font-semibold',
        dotColor: 'bg-secondary-500',
      },
      success: {
        container: 'bg-success-50 text-success-700 border border-success-200 font-semibold',
        dotColor: 'bg-success-500',
      },
      warning: {
        container: 'bg-warning-50 text-warning-800 border border-warning-200 font-semibold',
        dotColor: 'bg-warning-500',
      },
      danger: {
        container: 'bg-danger-50 text-danger-700 border border-danger-200 font-semibold',
        dotColor: 'bg-danger-500',
      },
      info: {
        container: 'bg-info-50 text-info-700 border border-info-200 font-semibold',
        dotColor: 'bg-info-500',
      },
      outline: {
        container: 'bg-surface text-ink-muted border border-border-subtle font-medium',
        dotColor: 'bg-ink-helper',
      },
      neutral: {
        container: 'bg-slate-100 text-slate-700 border border-slate-200 font-semibold',
        dotColor: 'bg-slate-400',
      },
    };

    const sizeStyles = {
      sm: 'text-xs px-2 py-0.5 rounded-full gap-1',
      md: 'text-xs px-2.5 py-1 rounded-full gap-1.5',
      lg: 'text-sm px-3.5 py-1.5 rounded-full gap-2',
    };

    const current = variantStyles[variant];

    return (
      <span
        ref={ref}
        className={`inline-flex items-center justify-center select-none whitespace-nowrap transition-colors ${sizeStyles[size]} ${current.container} ${className}`}
        {...props}
      >
        {dot && current.dotColor && (
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${current.dotColor}`} />
        )}
        {icon && <span className="inline-flex shrink-0">{icon}</span>}
        {variant === 'blood' ? (
          <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>{children}</bdi>
        ) : (
          <span>{children}</span>
        )}
      </span>
    );
  }
);

Badge.displayName = 'Badge';
