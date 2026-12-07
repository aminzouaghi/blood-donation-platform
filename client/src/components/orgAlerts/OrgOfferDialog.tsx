import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import { X, AlertCircle, Send } from 'lucide-react';
import type { BloodType } from '../../types/auth';
import type { OrgAlertItem } from '../../types/orgAlert';
import { formatUnits } from '../../lib/formatters';
import { BloodTypeLabel, Button, Input, ModalPortal } from '../ui';
import { getOfferMaxUnits, getOrgAlertRemainingNeeded } from './orgAlertHelpers';

export interface OrgOfferDialogProps {
  isOpen: boolean;
  alert: OrgAlertItem | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onConfirm: (
    alertId: string,
    bloodType: BloodType,
    unitsOffered: number
  ) => Promise<void>;
}

export const OrgOfferDialog: FC<OrgOfferDialogProps> = ({
  isOpen,
  alert,
  isSubmitting,
  serverError,
  onClose,
  onConfirm,
}) => {
  const [selectedBloodType, setSelectedBloodType] = useState<BloodType | null>(null);
  const [unitsInput, setUnitsInput] = useState<string>('1');
  const [localError, setLocalError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen || !alert) return;

    const initialBt =
      alert.myResponse.status === 'OFFERED' &&
      alert.myResponse.bloodType &&
      alert.compatibleStock.some((s) => s.bloodType === alert.myResponse.bloodType)
        ? alert.myResponse.bloodType
        : alert.compatibleStock[0]?.bloodType ?? null;

    const maxForBt = getOfferMaxUnits(alert, initialBt);
    const initialUnits =
      alert.myResponse.status === 'OFFERED' &&
      alert.myResponse.unitsOffered &&
      alert.myResponse.unitsOffered <= maxForBt
        ? alert.myResponse.unitsOffered
        : Math.max(1, Math.min(maxForBt, 1));

    setSelectedBloodType(initialBt);
    setUnitsInput(String(initialUnits));
    setLocalError(null);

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
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  const visibleError = localError || serverError;

  useEffect(() => {
    if (!isOpen || !visibleError || !errorRef.current) return;
    errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    errorRef.current.focus({ preventScroll: true });
  }, [isOpen, visibleError]);

  if (!isOpen || !alert) return null;

  const remainingNeeded = getOrgAlertRemainingNeeded(alert);
  const maxUnits = getOfferMaxUnits(alert, selectedBloodType);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedBloodType) {
      setLocalError('يرجى اختيار فصيلة الدم المتوفرة لتقديم العرض.');
      return;
    }
    const parsed = Number.parseInt(unitsInput, 10);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setLocalError('عدد الوحدات المعروضة يجب أن يكون وحدة واحدة على الأقل.');
      return;
    }
    if (parsed > maxUnits) {
      setLocalError(
        `الحد الأقصى المتاح للعرض من هذه الفصيلة هو ${formatUnits(maxUnits)}.`
      );
      return;
    }
    setLocalError(null);
    await onConfirm(alert.alertId, selectedBloodType, parsed);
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
          aria-labelledby="org-offer-dialog-title"
          className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4 text-start"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
            <div className="flex items-center gap-2 min-w-0">
              <Send className="w-5 h-5 text-secondary-700 shrink-0" />
              <h3
                id="org-offer-dialog-title"
                className="text-base sm:text-lg font-bold text-ink"
              >
                {alert.myResponse.status === 'OFFERED'
                  ? 'تعديل عرض الوحدات'
                  : 'تقديم عرض وحدات دم'}
              </h3>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="إغلاق نافذة تقديم العرض"
              className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Summary */}
          <div className="p-3.5 rounded-xl bg-app border border-border-subtle space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">المؤسسة الطالبة:</span>
              <span className="font-bold text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                <bdi dir="auto">{alert.requestingOrganization.name}</bdi>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">الفصيلة المطلوبة:</span>
              <BloodTypeLabel value={alert.bloodType} showBadge variant="soft" size="sm" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">المتبقي المطلوب:</span>
              <span className="font-bold text-ink">{formatUnits(remainingNeeded)}</span>
            </div>
          </div>

          {visibleError && (
            <div
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              className="p-3.5 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs flex items-start gap-2.5 focus:outline-none"
            >
              <AlertCircle className="w-4 h-4 text-danger-600 shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">{visibleError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">
                اختر الفصيلة المتوافقة من مخزونك الصافي:
              </label>
              <div className="grid grid-cols-1 gap-2">
                {alert.compatibleStock.map((item) => {
                  const isSelected = selectedBloodType === item.bloodType;
                  return (
                    <button
                      key={item.bloodType}
                      type="button"
                      disabled={isSubmitting || item.netAvailable <= 0}
                      onClick={() => {
                        setSelectedBloodType(item.bloodType);
                        setLocalError(null);
                        const nextMax = getOfferMaxUnits(alert, item.bloodType);
                        const curr = Number.parseInt(unitsInput, 10);
                        if (!Number.isInteger(curr) || curr < 1 || curr > nextMax) {
                          setUnitsInput(String(Math.max(1, Math.min(nextMax, 1))));
                        }
                      }}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-secondary-50 border-secondary-600 text-secondary-800 font-bold'
                          : 'bg-surface border-border-subtle text-ink hover:bg-app'
                      } disabled:opacity-50`}
                    >
                      <span className="flex items-center gap-2">
                        <BloodTypeLabel value={item.bloodType} size="sm" />
                        <span className="text-ink-helper font-normal">
                          {item.isExactMatch ? '(تطابق تام)' : '(بديل متوافق)'}
                        </span>
                      </span>
                      <span>
                        الصافي: <strong>{formatUnits(item.netAvailable)}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="org-offer-units-input"
                className="block text-xs font-semibold text-ink"
              >
                عدد الوحدات المعروضة (الحد الأقصى: {formatUnits(maxUnits)})
              </label>
              <Input
                id="org-offer-units-input"
                type="number"
                dir="ltr"
                min={1}
                max={Math.max(1, maxUnits)}
                step={1}
                disabled={isSubmitting || maxUnits <= 0}
                value={unitsInput}
                onChange={(e) => {
                  setUnitsInput(e.target.value);
                  setLocalError(null);
                }}
              />
            </div>

            <p className="text-xs text-ink-helper leading-relaxed">
              تقديم العرض لا يخصم مخزونك الآن؛ وإذا حجزت المؤسسة الطالبة هذا العرض سيُخصّص مؤقتًا لمدة 60 دقيقة ريثما يُؤكَّد الاستلام.
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-border-divider">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleClose}
                disabled={isSubmitting}
                className="min-h-[44px] text-xs"
              >
                تراجع
              </Button>
              <Button
                type="submit"
                variant="secondary"
                size="md"
                isLoading={isSubmitting}
                disabled={maxUnits <= 0}
                className="min-h-[44px] text-xs"
              >
                {alert.myResponse.status === 'OFFERED' ? 'تحديث العرض' : 'إرسال العرض'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
