import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import { X, AlertCircle, XCircle } from 'lucide-react';
import {
  CANCELLATION_REASON_MAX,
  CANCELLATION_REASON_MIN,
  type BloodRequestItem,
} from '../../types/bloodRequest';
import { getUrgencyLabel } from '../../lib/bloodRequestLabels';
import { formatUnits } from '../../lib/formatters';
import { BloodTypeLabel, Button, ModalPortal } from '../ui';

export interface BloodRequestCancelDialogProps {
  isOpen: boolean;
  request: BloodRequestItem | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onConfirm: (requestId: string, reason: string) => Promise<void>;
}

export const BloodRequestCancelDialog: FC<BloodRequestCancelDialogProps> = ({
  isOpen,
  request,
  isSubmitting,
  serverError,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen || !request) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setReason('');
    setValidationError(null);

    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen, request?.id]);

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

  if (!isOpen || !request) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setValidationError(null);

    const trimmed = reason.trim();
    if (trimmed.length < CANCELLATION_REASON_MIN) {
      setValidationError(
        `سبب الإلغاء يجب أن يتكون من ${CANCELLATION_REASON_MIN} أحرف على الأقل.`
      );
      return;
    }
    if (trimmed.length > CANCELLATION_REASON_MAX) {
      setValidationError(
        `سبب الإلغاء يجب ألا يتجاوز ${CANCELLATION_REASON_MAX} حرف.`
      );
      return;
    }

    await onConfirm(request.id, trimmed);
  };

  const displayError = validationError || serverError;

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
          aria-labelledby="blood-request-cancel-title"
          className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4 text-start"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
            <div className="flex items-center gap-2 min-w-0">
              <XCircle className="w-5 h-5 text-danger-700 shrink-0" />
              <h3
                id="blood-request-cancel-title"
                className="text-base sm:text-lg font-bold text-ink"
              >
                تأكيد إلغاء طلب الدم
              </h3>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="إغلاق نافذة تأكيد الإلغاء"
              className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Request Summary */}
          <div className="p-3.5 rounded-xl bg-app border border-border-subtle space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">الفصيلة المطلوبة:</span>
              <BloodTypeLabel
                value={request.bloodType}
                showBadge
                variant="soft"
                size="sm"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">الكمية:</span>
              <span className="font-bold text-ink">
                {formatUnits(request.unitsNeeded)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">الاستعجال:</span>
              <span className="font-bold text-ink">
                {getUrgencyLabel(request.urgency)}
              </span>
            </div>
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">
            سيُسجَّل هذا الطلب بحالة ملغى في سجل المؤسسة مع حفظ سبب الإلغاء.
          </p>

          {displayError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-semibold flex items-start gap-2 leading-relaxed break-words [overflow-wrap:anywhere]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-danger-500 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="blood-request-cancel-reason"
                className="text-sm font-semibold text-ink block"
              >
                سبب الإلغاء
                <span className="text-primary-600 ms-1 font-bold">*</span>
              </label>
              <textarea
                ref={textareaRef}
                id="blood-request-cancel-reason"
                rows={3}
                maxLength={CANCELLATION_REASON_MAX}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
                placeholder="مثال: تم تأمين الوحدات المطلوبة من مخزون المؤسسة..."
                className="w-full p-3 rounded-xl bg-surface border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 text-sm text-ink placeholder:text-placeholder resize-none outline-none transition-all disabled:bg-surface-muted"
              />
              <div className="flex items-center justify-between text-xs text-ink-helper">
                <span>
                  الحد الأدنى {CANCELLATION_REASON_MIN} أحرف بعد إزالة الفراغات
                </span>
                <span>
                  {reason.trim().length} / {CANCELLATION_REASON_MAX}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-divider">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
                className="min-h-[44px]"
              >
                تراجع
              </Button>
              <Button
                type="submit"
                variant="danger"
                isLoading={isSubmitting}
                className="min-h-[44px]"
              >
                {isSubmitting ? 'جاري الإلغاء...' : 'تأكيد الإلغاء'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
