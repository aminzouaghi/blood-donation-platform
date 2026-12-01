import { useRef, type KeyboardEvent, type FC } from 'react';
import { BloodType } from '../../types/auth';

export interface BloodTypeOption {
  value: BloodType;
  label: string;
}

// Ordered strictly as requested: A+, A-, B+, B-, AB+, AB-, O+, O-
const BLOOD_TYPE_OPTIONS: BloodTypeOption[] = [
  { value: 'A_POS', label: 'A+' },
  { value: 'A_NEG', label: 'A-' },
  { value: 'B_POS', label: 'B+' },
  { value: 'B_NEG', label: 'B-' },
  { value: 'AB_POS', label: 'AB+' },
  { value: 'AB_NEG', label: 'AB-' },
  { value: 'O_POS', label: 'O+' },
  { value: 'O_NEG', label: 'O-' },
];

export interface BloodTypePickerProps {
  value: BloodType | null;
  onChange: (value: BloodType) => void;
  error?: string | null;
  label?: string;
  required?: boolean;
  hintText?: string;
  showNote?: boolean;
}

export const BloodTypePicker: FC<BloodTypePickerProps> = ({
  value,
  onChange,
  error,
  label = 'فصيلة الدم',
  required = true,
  hintText = 'اختر زمرة دمك بدقة',
  showNote = true,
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
          {hintText && (
            <span className="text-xs text-ink-muted font-normal">{hintText}</span>
          )}
        </label>
      )}

      {/* 8 Blood Type Chips: 4 cols on desktop, 2 or 4 on mobile */}
      <div
        ref={containerRef}
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      >
        {(() => {
          const hasSelection = BLOOD_TYPE_OPTIONS.some((opt) => opt.value === value);
          return BLOOD_TYPE_OPTIONS.map((opt, idx) => {
            const isSelected = value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected || (!hasSelection && idx === 0) ? 0 : -1}
                onClick={() => onChange(opt.value)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`min-h-[48px] px-3 py-2.5 rounded-xl flex items-center justify-center transition-all duration-150 outline-none select-none active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 ${
                  isSelected
                    ? 'bg-primary-600 text-white font-black shadow-primary border border-primary-600 ring-2 ring-primary-300 ring-offset-1'
                    : 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100/90 hover:border-primary-300 font-bold'
                }`}
              >
                <bdi
                  dir="ltr"
                  className="text-lg font-extrabold tracking-normal leading-none"
                  style={{ unicodeBidi: 'isolate' }}
                >
                  {opt.label}
                </bdi>
              </button>
            );
          });
        })()}
      </div>

      {/* Clinical guidance helper line (>= 12px, text-ink-helper, contrast >= 4.5:1) */}
      {showNote && (
        <div className="flex items-center gap-1.5 text-xs text-ink-helper pt-0.5">
          <span className="text-ink-muted font-semibold">ملاحظة:</span>
          <span>
            فصيلة <bdi dir="ltr" className="font-bold text-ink" style={{ unicodeBidi: 'isolate' }}>O-</bdi> معطي عام، وفصيلة <bdi dir="ltr" className="font-bold text-ink" style={{ unicodeBidi: 'isolate' }}>AB+</bdi> مستقبل عام.
          </span>
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-danger-700 mt-1">
          {error}
        </p>
      )}
    </div>
  );
};
