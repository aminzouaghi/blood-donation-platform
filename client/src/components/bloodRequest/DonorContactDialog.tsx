import { useEffect, useRef, useState, type FC } from 'react';
import { X, AlertCircle, Phone, ShieldAlert, EyeOff } from 'lucide-react';
import type { AcceptedDonorResponseItem } from '../../types/donorResponse';
import { discloseDonorContact } from '../../lib/donorResponseApi';
import { getDistanceKmParts } from '../../lib/donorAlertLabels';
import { toArabicError } from '../../lib/errors';
import { BloodTypeLabel, Button, ModalPortal } from '../ui';
import { DONOR_CONTACT_CONFIRM_TEXT } from './bloodRequestHelpers';

const AUTO_HIDE_PHONE_MS = 60_000;

export interface DonorContactDialogProps {
  isOpen: boolean;
  requestId: string | null;
  response: AcceptedDonorResponseItem | null;
  onClose: () => void;
  onDisclosed: () => void;
}

export const DonorContactDialog: FC<DonorContactDialogProps> = ({
  isOpen,
  requestId,
  response,
  onClose,
  onDisclosed,
}) => {
  const [disclosedPhone, setDisclosedPhone] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  // Clear ephemeral phone state and timer when dialog closes, changes target, or unmounts
  useEffect(() => {
    if (!isOpen || !response) {
      clearHideTimer();
      setDisclosedPhone(null);
      setServerError(null);
      setIsSubmitting(false);
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    clearHideTimer();
    setDisclosedPhone(null);
    setServerError(null);

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      clearHideTimer();
      setDisclosedPhone(null);
    };
  }, [isOpen, response?.responseId]);

  const handleClose = () => {
    if (isSubmitting) return;
    clearHideTimer();
    setDisclosedPhone(null);
    setServerError(null);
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

  if (!isOpen || !requestId || !response) return null;

  const distanceParts = getDistanceKmParts(response.distanceKm);

  const handleConfirmReveal = async () => {
    if (isSubmitting) return;
    setServerError(null);
    setIsSubmitting(true);

    try {
      const res = await discloseDonorContact(requestId, response.responseId);
      setDisclosedPhone(res.phone);
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(() => {
        setDisclosedPhone(null);
        hideTimerRef.current = null;
        onClose();
      }, AUTO_HIDE_PHONE_MS);
      onDisclosed();
    } catch (err: any) {
      if (err?.handled) return;
      setServerError(
        toArabicError(err, 'تعذر عرض رقم الهاتف حاليًا، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsSubmitting(false);
    }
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
          aria-labelledby="donor-contact-dialog-title"
          className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4 text-start"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
            <div className="flex items-center gap-2 min-w-0">
              <Phone className="w-5 h-5 text-secondary-700 shrink-0" />
              <h3
                id="donor-contact-dialog-title"
                className="text-base sm:text-lg font-bold text-ink"
              >
                عرض رقم هاتف المتبرع
              </h3>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="إغلاق نافذة عرض رقم الهاتف"
              className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Accepted Donor Summary (no IDs or PII) */}
          <div className="p-3.5 rounded-xl bg-app border border-border-subtle space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">فصيلة المتبرع:</span>
              <BloodTypeLabel
                value={response.bloodType}
                showBadge
                variant="soft"
                size="sm"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-medium">المسافة التقريبية:</span>
              <span className="font-bold text-ink">
                {distanceParts.value !== null ? (
                  <>
                    {distanceParts.prefix}{' '}
                    <bdi dir="ltr">{distanceParts.value}</bdi>{' '}
                    {distanceParts.unit}
                  </>
                ) : (
                  distanceParts.prefix
                )}
              </span>
            </div>
          </div>

          {disclosedPhone ? (
            <div className="space-y-3">
              {/* Deliberately NOT inside aria-live so screen readers/extensions don't broadcast phone */}
              <div className="p-4 rounded-xl bg-secondary-50 border border-secondary-200 text-center space-y-2">
                <span className="block text-xs font-semibold text-secondary-800">
                  رقم هاتف المتبرع للتنسيق
                </span>
                <bdi
                  dir="ltr"
                  className="block text-xl font-extrabold text-ink tracking-wide select-all"
                >
                  {disclosedPhone}
                </bdi>
                <span className="block text-xs text-ink-muted">
                  يُخفى الرقم تلقائيًا بعد دقيقة واحدة وعند إغلاق النافذة.
                </span>
              </div>

              <div className="flex justify-end pt-2 border-t border-border-divider">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={handleClose}
                  icon={<EyeOff className="w-4 h-4" />}
                  className="w-full sm:w-auto min-h-[44px]"
                >
                  إخفاء
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded-xl bg-warning-50 border border-warning-200 text-warning-800 text-xs font-medium flex items-start gap-2.5 leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-warning-500 shrink-0 mt-0.5" />
                <span>{DONOR_CONTACT_CONFIRM_TEXT}</span>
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
                  تراجع
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  isLoading={isSubmitting}
                  disabled={isSubmitting}
                  onClick={handleConfirmReveal}
                  icon={<Phone className="w-4 h-4" />}
                  className="w-full sm:w-auto min-h-[44px]"
                >
                  عرض الرقم
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};
