import { useEffect, useRef, type FC } from 'react';
import { X, AlertCircle, ShieldCheck } from 'lucide-react';
import type { DonorAlertItem } from '../../types/donorAlert';
import { getUrgencyLabel } from '../../lib/bloodRequestLabels';
import { formatUnits } from '../../lib/formatters';
import { BloodTypeLabel, Button, ModalPortal } from '../ui';
import { buildAcceptDialogCopy } from './donorAlertHelpers';

export interface DonorAcceptDialogProps {
  isOpen: boolean;
  alert: DonorAlertItem | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onConfirm: (alertId: string) => Promise<void>;
}

export const DonorAcceptDialog: FC<DonorAcceptDialogProps> = ({
  isOpen,
  alert,
  isSubmitting,
  serverError,
  onClose,
  onConfirm,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen || !alert) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen, alert?.alertId]);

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

  useEffect(() => {
    if (!isOpen || !serverError || !errorRef.current) return;
    errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    errorRef.current.focus({ preventScroll: true });
  }, [isOpen, serverError]);

  if (!isOpen || !alert) return null;

  const copy = buildAcceptDialogCopy(alert.organization.name);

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
          aria-labelledby="donor-accept-dialog-title"
          className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4 text-start"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-5 h-5 text-secondary-700 shrink-0" />
              <h3
                id="donor-accept-dialog-title"
                className="text-base sm:text-lg font-bold text-ink"
              >
                {copy.title}
              </h3>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="إغلاق نافذة تأكيد المشاركة"
              className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Summary */}
          <div className="p-3.5 rounded-xl bg-app border border-border-subtle space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">المؤسسة الطالبة:</span>
              <span className="font-bold text-ink text-end break-words [overflow-wrap:anywhere]">
                <bdi dir="auto">{alert.organization.name}</bdi>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">الفصيلة المطلوبة:</span>
              <BloodTypeLabel
                value={alert.bloodType}
                showBadge
                variant="soft"
                size="sm"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">الكمية المطلوبة:</span>
              <span className="font-bold text-ink">
                {formatUnits(alert.unitsNeeded)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">الاستعجال:</span>
              <span className="font-bold text-ink">
                {getUrgencyLabel(alert.urgency)}
              </span>
            </div>
          </div>

          <p className="text-sm text-ink leading-relaxed break-words [overflow-wrap:anywhere]">
            {copy.bodyParts.beforeOrg}
            <bdi
              dir="auto"
              className="font-semibold break-words [overflow-wrap:anywhere]"
            >
              {copy.bodyParts.orgName}
            </bdi>
            {copy.bodyParts.afterOrg}
          </p>

          {serverError && (
            <div
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-semibold flex items-start gap-2 leading-relaxed break-words [overflow-wrap:anywhere] outline-none focus-visible:ring-2 focus-visible:ring-danger-500"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-danger-500 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-2 border-t border-border-divider">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[44px]"
            >
              {copy.cancelLabel}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              onClick={() => onConfirm(alert.alertId)}
              className="w-full sm:w-auto min-h-[44px] whitespace-normal text-center leading-snug"
            >
              {copy.confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
