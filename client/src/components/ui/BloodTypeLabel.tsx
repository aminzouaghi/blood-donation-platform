import { type FC, type HTMLAttributes } from 'react';
import { BloodType } from '../../types/auth';

export interface BloodTypeLabelProps extends HTMLAttributes<HTMLSpanElement> {
  value: BloodType | string;
  showBadge?: boolean;
  variant?: 'solid' | 'soft' | 'plain';
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Transforms blood type enums (e.g. 'O_POS', 'A_NEG') or strings to clean symbols ('O+', 'A-').
 */
export const formatBloodType = (raw: string): string => {
  if (!raw) return '';
  return raw
    .replace('_POS', '+')
    .replace('_NEG', '-')
    .replace('POS', '+')
    .replace('NEG', '-');
};

/**
 * BloodTypeLabel ensures blood types (A+, O-, AB+, etc.) are isolated via <bdi dir="ltr">
 * so that RTL layouts never invert the symbol to (+O, -O).
 */
export const BloodTypeLabel: FC<BloodTypeLabelProps> = ({
  value,
  showBadge = false,
  variant = 'plain',
  size = 'md',
  className = '',
  ...props
}) => {
  const formatted = formatBloodType(value);

  if (!showBadge) {
    return (
      <bdi
        dir="ltr"
        className={`inline-block font-bold tracking-normal ${className}`}
        style={{ unicodeBidi: 'isolate' }}
        {...props}
      >
        {formatted}
      </bdi>
    );
  }

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5 rounded-full',
    md: 'text-sm px-2.5 py-1 rounded-full',
    lg: 'text-base px-3.5 py-1.5 rounded-full',
  };

  const variantStyles = {
    solid: 'bg-primary-600 text-white font-extrabold shadow-sm',
    soft: 'bg-primary-50 text-primary-700 border border-primary-200 font-bold',
    plain: 'font-bold',
  };

  return (
    <span
      className={`inline-flex items-center justify-center select-none ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      <bdi
        dir="ltr"
        className="font-extrabold tracking-normal"
        style={{ unicodeBidi: 'isolate' }}
      >
        {formatted}
      </bdi>
    </span>
  );
};
