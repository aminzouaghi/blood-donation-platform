import { useRef, type KeyboardEvent, type FC } from 'react';
import { BloodType } from '../../types/auth';

export interface BloodTypeOption {
  value: BloodType;
  label: string;
  tag?: string;
}

const BLOOD_TYPE_OPTIONS: BloodTypeOption[] = [
  { value: 'O_NEG', label: 'O-', tag: 'معطي عام' },
  { value: 'O_POS', label: 'O+' },
  { value: 'A_NEG', label: 'A-' },
  { value: 'A_POS', label: 'A+' },
  { value: 'B_NEG', label: 'B-' },
  { value: 'B_POS', label: 'B+' },
  { value: 'AB_NEG', label: 'AB-' },
  { value: 'AB_POS', label: 'AB+', tag: 'مستقبل عام' },
];

export interface BloodTypePickerProps {
  value: BloodType;
  onChange: (value: BloodType) => void;
  error?: string | null;
  label?: string;
  required?: boolean;
}

export const BloodTypePicker: FC<BloodTypePickerProps> = ({
  value,
  onChange,
  error,
  label = 'فصيلة الدم',
  required = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let targetIndex = -1;
    const total = BLOOD_TYPE_OPTIONS.length;

    switch (e.key) {
      // In RTL: ArrowLeft moves to next item, ArrowRight moves to previous item
      case 'ArrowLeft':
        e.preventDefault();
        targetIndex = (currentIndex + 1) % total;
        break;
      case 'ArrowRight':
        e.preventDefault();
        targetIndex = (currentIndex - 1 + total) % total;
        break;
      case 'ArrowDown':
        e.preventDefault();
        targetIndex = (currentIndex + 4) % total;
        break;
      case 'ArrowUp':
        e.preventDefault();
        targetIndex = (currentIndex - 4 + total) % total;
        break;
      case 'Home':
        e.preventDefault();
        targetIndex = 0;
        break;
      case 'End':
        e.preventDefault();
        targetIndex = total - 1;
        break;
      default:
        break;
    }

    if (targetIndex >= 0) {
      const nextOption = BLOOD_TYPE_OPTIONS[targetIndex];
      onChange(nextOption.value);
      // Focus the newly selected button
      const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
      buttons?.[targetIndex]?.focus();
    }
  };

  return (
    <div className="w-full flex flex-col gap-2">
      {label && (
        <label className="text-sm font-semibold text-ink flex items-center justify-between">
          <span>
            {label}
            {required && <span className="text-primary-600 ms-1 font-bold">*</span>}
          </span>
          <span className="text-xs text-ink-helper font-normal">اختر زمرة دمك بدقة</span>
        </label>
      )}

      <div
        ref={containerRef}
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      >
        {BLOOD_TYPE_OPTIONS.map((opt, idx) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`min-h-[50px] px-3 py-2 rounded-xl flex flex-col items-center justify-center transition-all duration-150 outline-none select-none active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 ${
                isSelected
                  ? 'bg-primary-600 text-white font-black shadow-primary border border-primary-600 ring-2 ring-primary-300 ring-offset-1'
                  : 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100/90 hover:border-primary-300 font-bold'
              }`}
            >
              <span className="text-base tracking-wider leading-none">
                {opt.label}
              </span>
              {opt.tag ? (
                <span
                  className={`text-[10px] font-semibold mt-1 leading-none ${
                    isSelected ? 'text-primary-100' : 'text-primary-600'
                  }`}
                >
                  {opt.tag}
                </span>
              ) : (
                <span className="h-[10px] mt-1" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <p className="text-xs font-medium text-danger-700 mt-1">
          {error}
        </p>
      )}
    </div>
  );
};
