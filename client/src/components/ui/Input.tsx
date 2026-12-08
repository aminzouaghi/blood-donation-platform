import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  helperText?: string;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      startIcon,
      endIcon,
      id,
      required,
      disabled,
      className = '',
      containerClassName = '',
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    const isLtr = props.dir === 'ltr' || props.type === 'tel';
    const paddingLeftClass = isLtr
      ? endIcon
        ? 'pl-14'
        : 'pl-3.5'
      : endIcon
      ? 'pe-14'
      : 'pe-3.5';

    const paddingRightClass = isLtr
      ? startIcon
        ? 'pr-11'
        : 'pr-3.5'
      : startIcon
      ? 'ps-11'
      : 'ps-3.5';

    return (
      <div className={`w-full flex flex-col gap-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-semibold text-ink flex items-center justify-between"
          >
            <span>
              {label}
              {required && <span className="text-primary-600 ms-1 font-bold">*</span>}
            </span>
          </label>
        )}

        <div className="relative flex items-center">
          {startIcon && (
            <div className="absolute start-3.5 pointer-events-none text-ink-muted flex items-center justify-center">
              {startIcon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            required={required}
            disabled={disabled}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : helperText ? helperId : undefined}
            className={`w-full min-h-[44px] ${paddingLeftClass} ${paddingRightClass} py-2.5 text-sm rounded-xl bg-surface text-ink placeholder:text-placeholder border transition-all duration-150 ease-in-out outline-none disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed ${
              error
                ? 'border-danger-500 focus:border-danger-600 focus:ring-2 focus:ring-danger-500/20'
                : 'border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20'
            } ${className}`}
            {...props}
          />

          {endIcon && (
            <div className="absolute end-3.5 flex items-center justify-center text-ink-muted">
              {endIcon}
            </div>
          )}
        </div>

        {error && (
          <p id={errorId} className="flex items-center gap-1.5 text-xs font-medium text-danger-700 mt-0.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-danger-500" />
            <span>{error}</span>
          </p>
        )}

        {!error && helperText && (
          <p id={helperId} className="text-xs font-medium text-ink-helper mt-0.5">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
