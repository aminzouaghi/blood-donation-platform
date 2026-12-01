import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import {
  X,
  AlertOctagon,
  AlertTriangle,
  Clock,
  Info,
  AlertCircle,
  ClipboardPlus,
} from 'lucide-react';
import type { BloodType } from '../../types/auth';
import {
  REQUEST_UNITS_MAX,
  REQUEST_UNITS_MIN,
  type CompatibilityMode,
  type CreateBloodRequestPayload,
  type UrgencyLevel,
} from '../../types/bloodRequest';
import {
  COMPATIBILITY_MODE_OPTIONS,
  URGENCY_OPTIONS,
} from '../../lib/bloodRequestLabels';
import { BloodTypePicker, Button, Input, ModalPortal } from '../ui';

export interface BloodRequestCreateDialogProps {
  isOpen: boolean;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateBloodRequestPayload) => Promise<void>;
}

const URGENCY_ICONS: Record<UrgencyLevel, JSX.Element> = {
  CRITICAL: <AlertOctagon className="w-4 h-4 shrink-0" />,
  HIGH: <AlertTriangle className="w-4 h-4 shrink-0" />,
  MEDIUM: <Clock className="w-4 h-4 shrink-0" />,
  LOW: <Info className="w-4 h-4 shrink-0" />,
};

export const BloodRequestCreateDialog: FC<BloodRequestCreateDialogProps> = ({
  isOpen,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}) => {
  const [bloodType, setBloodType] = useState<BloodType>('O_NEG');
  const [unitsInput, setUnitsInput] = useState<string>('1');
  const [urgency, setUrgency] = useState<UrgencyLevel>('HIGH');
  const [compatibilityMode, setCompatibilityMode] =
    useState<CompatibilityMode>('COMPATIBLE');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setBloodType('O_NEG');
    setUnitsInput('1');
    setUrgency('HIGH');
    setCompatibilityMode('COMPATIBLE');
    setValidationError(null);
    setErrorNonce(0);

    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
    window.setTimeout(() => {
      previousFocusRef.current?.focus();
    }, 30);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting]);

  const displayError = validationError || serverError;

  useEffect(() => {
    if (!isOpen || !displayError || !alertRef.current) return;
    alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    alertRef.current.focus({ preventScroll: true });
  }, [isOpen, displayError, errorNonce]);

  if (!isOpen) return null;

  const parseStrictPositiveInt = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const n = Number(trimmed);
    return Number.isSafeInteger(n) ? n : null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setValidationError(null);

    const parsedUnits = parseStrictPositiveInt(unitsInput);
    if (
      parsedUnits === null ||
      parsedUnits < REQUEST_UNITS_MIN ||
      parsedUnits > REQUEST_UNITS_MAX
    ) {
      setValidationError(
        `عدد الوحدات المطلوبة يجب أن يكون عددًا صحيحًا بين ${REQUEST_UNITS_MIN} و${REQUEST_UNITS_MAX} وحدة.`
      );
      setErrorNonce((n) => n + 1);
      return;
    }

    await onSubmit({
      bloodType,
      unitsNeeded: parsedUnits,
      urgency,
      compatibilityMode,
    });
  };

  return (
    <ModalPortal>
      <div
        role="presentation"
        className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={handleClose}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="blood-request-create-title"
          className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-5 text-start"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
            <h3
              id="blood-request-create-title"
              className="text-base sm:text-lg font-bold text-ink"
            >
              إنشاء طلب دم
            </h3>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="إغلاق نافذة إنشاء الطلب"
              className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {displayError && (
            <div
              ref={alertRef}
              role="alert"
              tabIndex={-1}
              className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-semibold flex items-start gap-2 leading-relaxed break-words [overflow-wrap:anywhere] outline-none focus-visible:ring-2 focus-visible:ring-danger-500"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-danger-500 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Blood Type */}
            <BloodTypePicker
              value={bloodType}
              onChange={setBloodType}
              label="فصيلة الدم المطلوبة"
              hintText="اختر الفصيلة المطلوبة بدقة"
              showNote={false}
              required
            />

            {/* 2. Units Needed */}
            <Input
              id="blood-request-units"
              type="number"
              inputMode="numeric"
              min={REQUEST_UNITS_MIN}
              max={REQUEST_UNITS_MAX}
              step={1}
              required
              dir="ltr"
              label="عدد الوحدات المطلوبة"
              helperText={`عدد صحيح من ${REQUEST_UNITS_MIN} إلى ${REQUEST_UNITS_MAX} وحدة (حد أولي للمنصة قابل للمراجعة)`}
              value={unitsInput}
              onChange={(e) => setUnitsInput(e.target.value)}
              disabled={isSubmitting}
            />

            {/* 3. Urgency */}
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-ink block">
                مستوى الاستعجال
                <span className="text-primary-600 ms-1 font-bold">*</span>
              </span>
              <div
                role="radiogroup"
                aria-label="مستوى الاستعجال"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {URGENCY_OPTIONS.map((opt) => {
                  const selected = urgency === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setUrgency(opt.value)}
                      disabled={isSubmitting}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50 ${
                        selected
                          ? opt.value === 'CRITICAL'
                            ? 'bg-danger-50 border-danger-700 text-danger-700'
                            : opt.value === 'HIGH'
                            ? 'bg-primary-50 border-primary-600 text-primary-700'
                            : opt.value === 'MEDIUM'
                            ? 'bg-warning-50 border-warning-800 text-warning-800'
                            : 'bg-info-50 border-info-700 text-info-700'
                          : 'bg-surface border-border-subtle text-ink-muted hover:text-ink hover:bg-app'
                      }`}
                    >
                      {URGENCY_ICONS[opt.value]}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Compatibility Mode */}
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-ink block">
                نمط التطابق
                <span className="text-primary-600 ms-1 font-bold">*</span>
              </span>
              <div
                role="radiogroup"
                aria-label="نمط التطابق"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {COMPATIBILITY_MODE_OPTIONS.map((opt) => {
                  const selected = compatibilityMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCompatibilityMode(opt.value)}
                      disabled={isSubmitting}
                      className={`min-h-[44px] p-3 rounded-xl border text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-50 space-y-1 ${
                        selected
                          ? 'bg-secondary-50 border-secondary-700 text-secondary-800'
                          : 'bg-surface border-border-subtle text-ink hover:bg-app'
                      }`}
                    >
                      <span className="block text-xs font-bold">{opt.label}</span>
                      <span
                        className={`block text-xs leading-relaxed ${
                          selected ? 'text-secondary-800' : 'text-ink-muted'
                        }`}
                      >
                        {opt.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-divider">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
                className="min-h-[44px]"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
                icon={<ClipboardPlus className="w-4 h-4" />}
                className="min-h-[44px]"
              >
                {isSubmitting ? 'جاري تسجيل الطلب...' : 'تسجيل الطلب'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
