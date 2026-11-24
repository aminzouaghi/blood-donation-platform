import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: ReactNode;
  iconPosition?: 'start' | 'end';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      icon,
      iconPosition = 'start',
      children,
      className = '',
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold transition-all duration-150 ease-in-out outline-none select-none active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100 focus-visible:ring-2 focus-visible:ring-offset-2';

    const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-primary focus-visible:ring-primary-500',
      secondary:
        'bg-secondary-700 text-white hover:bg-secondary-800 active:bg-secondary-900 shadow-secondary focus-visible:ring-secondary-500',
      outline:
        'bg-surface border border-border-subtle text-ink hover:bg-app hover:text-primary-600 hover:border-primary-200 focus-visible:ring-primary-500',
      ghost:
        'bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:ring-primary-500',
      danger:
        'bg-danger-700 text-white hover:bg-danger-800 focus-visible:ring-danger-500',
    };

    const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-9 px-3 text-xs rounded-lg gap-1.5',
      md: 'min-h-[44px] px-4 py-2.5 text-sm rounded-xl gap-2',
      lg: 'min-h-[48px] px-6 py-3 text-base rounded-xl gap-2.5',
    };

    const isActuallyDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isActuallyDisabled}
        className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-current" />
            <span>{children}</span>
          </>
        ) : (
          <>
            {icon && iconPosition === 'start' && <span className="inline-flex shrink-0">{icon}</span>}
            <span>{children}</span>
            {icon && iconPosition === 'end' && <span className="inline-flex shrink-0">{icon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
