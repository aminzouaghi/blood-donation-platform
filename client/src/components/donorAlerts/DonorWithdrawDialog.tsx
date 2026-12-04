import { useEffect, useRef, type FC } from 'react';
import { X, AlertCircle, ShieldOff } from 'lucide-react';
import type { DonorAlertItem } from '../../types/donorAlert';
import { Button, ModalPortal } from '../ui';
import { buildWithdrawDialogCopy } from './donorAlertHelpers';

export interface DonorWithdrawDialogProps {
  isOpen: boolean;
  alert: DonorAlertItem | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onConfirm: (alertId: string) => Promise<void>;
}

export const DonorWithdrawDialog: FC<DonorWithdrawDialogProps> = ({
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

  const copy = buildWithdrawDialogCopy(
    alert.organization.name,
    alert.phoneDisclosedAt
  );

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
          aria-labelledby="donor-withdraw-dialog-title"
          className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4 text-start"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldOff className="w-5 h-5 text-danger-700 shrink-0" />
              <h3
                id="donor-withdraw-dialog-title"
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
              aria-label="إغلاق نافذة سحب الموافقة"
              className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-2.5">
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
            {copy.disclosedLine && (
              <p className="p-3 rounded-xl bg-info-50 border border-info-200 text-info-700 text-xs font-semibold leading-relaxed break-words [overflow-wrap:anywhere]">
                {copy.disclosedLine}
              </p>
            )}
          </div>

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
              variant="danger"
              size="md"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              onClick={() => onConfirm(alert.alertId)}
              className="w-full sm:w-auto min-h-[44px]"
            >
              {copy.confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
