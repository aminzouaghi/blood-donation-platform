import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import { X, Plus, Minus, ClipboardCheck, AlertCircle } from 'lucide-react';
import type { StockItem, UpdateStockPayload } from '../../types/stock';
import { formatUnits } from '../../lib/formatters';
import { BloodTypeLabel, Button, Input } from '../ui';
import { isRecorded } from './stockHelpers';

const DELTA_MIN = 1;
const DELTA_MAX = 500;
const SET_MIN = 0;
const SET_MAX = 9999;
const REASON_MAX = 200;

export interface StockAdjustDialogProps {
  isOpen: boolean;
  item: StockItem | null;
  canSet: boolean;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (payload: UpdateStockPayload) => Promise<void>;
}

type DialogTab = 'delta' | 'set';
type DeltaDirection = 'increment' | 'decrement';

export const StockAdjustDialog: FC<StockAdjustDialogProps> = ({
  isOpen,
  item,
  canSet,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}) => {
  const [activeTab, setActiveTab] = useState<DialogTab>('delta');
  const [direction, setDirection] = useState<DeltaDirection>('increment');
  const [deltaAmount, setDeltaAmount] = useState<string>('1');
  const [setValue, setSetValue] = useState<string>('0');
  const [reason, setReason] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const deltaInputRef = useRef<HTMLInputElement>(null);
  const setInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Reset form and capture triggering focus whenever dialog opens for an item
  useEffect(() => {
    if (!isOpen || !item) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setActiveTab('delta');
    setDirection('increment');
    setDeltaAmount('1');
    setSetValue(String(item.unitsAvailable));
    setReason('');
    setValidationError(null);

    const timer = window.setTimeout(() => {
      deltaInputRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen, item?.bloodType]);

  // Focus input when switching between tabs
  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    if (activeTab === 'delta') {
      deltaInputRef.current?.focus();
    } else {
      setInputRef.current?.focus();
    }
  }, [activeTab, isOpen]);

  // Restore focus on close
  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
    window.setTimeout(() => {
      previousFocusRef.current?.focus();
    }, 30);
  };

  // Escape key & focus trap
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

  if (!isOpen || !item) return null;

  const recorded = isRecorded(item);

  const parseStrictInt = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!/^-?\d+$/.test(trimmed)) return null;
    const n = Number(trimmed);
    return Number.isSafeInteger(n) ? n : null;
  };

  const parsedSetPreview = parseStrictInt(setValue);
  const isSetPreviewValid =
    parsedSetPreview !== null &&
    parsedSetPreview >= SET_MIN &&
    parsedSetPreview <= SET_MAX;
  const setDiff = isSetPreviewValid ? parsedSetPreview - item.unitsAvailable : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setValidationError(null);

    const trimmedReason = reason.trim();
    if (trimmedReason.length > REASON_MAX) {
      setValidationError(`السبب يجب ألا يتجاوز ${REASON_MAX} حرف.`);
      return;
    }

    if (activeTab === 'delta') {
      const parsed = parseStrictInt(deltaAmount);
      if (parsed === null || parsed < DELTA_MIN || parsed > DELTA_MAX) {
        setValidationError(`عدد الوحدات يجب أن يكون عددًا صحيحًا بين ${DELTA_MIN} و${DELTA_MAX}.`);
        return;
      }

      const signedDelta = direction === 'increment' ? parsed : -parsed;
      await onSubmit({
        mode: 'delta',
        value: signedDelta,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
      });
      return;
    }

    if (!canSet) {
      setValidationError('الجرد التصحيحي مقتصر على مدير المؤسسة فقط.');
      return;
    }

    const parsedNew = parseStrictInt(setValue);
    if (parsedNew === null || parsedNew < SET_MIN || parsedNew > SET_MAX) {
      setValidationError(`الرصيد الجديد يجب أن يكون عددًا صحيحًا بين ${SET_MIN} و${SET_MAX}.`);
      return;
    }

    if (trimmedReason.length === 0) {
      setValidationError('سبب الجرد التصحيحي إلزامي.');
      return;
    }

    await onSubmit({
      mode: 'set',
      value: parsedNew,
      reason: trimmedReason,
    });
  };

  const displayError = validationError || serverError;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-adjust-dialog-title"
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4 text-start"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-divider">
          <div className="flex items-center gap-2.5 min-w-0">
            <h3 id="stock-adjust-dialog-title" className="text-base sm:text-lg font-bold text-ink">
              تعديل رصيد الفصيلة
            </h3>
            <BloodTypeLabel value={item.bloodType} showBadge variant="soft" size="md" />
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="إغلاق النافذة"
            className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs (Manager gets Delta + Set; Staff gets Delta only) */}
        {canSet && (
          <div
            role="tablist"
            aria-label="نمط تعديل المخزون"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-app border border-border-subtle"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'delta'}
              onClick={() => setActiveTab('delta')}
              disabled={isSubmitting}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 ${
                activeTab === 'delta'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              زيادة / نقصان
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'set'}
              onClick={() => setActiveTab('set')}
              disabled={isSubmitting}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 flex items-center justify-center gap-1.5 ${
                activeTab === 'set'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>جرد تصحيحي</span>
            </button>
          </div>
        )}

        {/* Current balance pill */}
        <div className="p-3 rounded-xl bg-app border border-border-subtle flex items-center justify-between text-xs">
          <span className="font-medium text-ink-muted">الرصيد الحالي في السجل:</span>
          <span className="font-bold text-ink">
            {recorded ? formatUnits(item.unitsAvailable) : 'غير مسجّل'}
          </span>
        </div>

        {/* Error banner */}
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
          {activeTab === 'delta' ? (
            <>
              <div className="space-y-1.5">
                <span className="text-sm font-semibold text-ink block">نوع العملية</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirection('increment')}
                    disabled={isSubmitting}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 ${
                      direction === 'increment'
                        ? 'bg-secondary-50 border-secondary-700 text-secondary-800'
                        : 'bg-surface border-border-subtle text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>زيادة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection('decrement')}
                    disabled={isSubmitting}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500 ${
                      direction === 'decrement'
                        ? 'bg-danger-50 border-danger-700 text-danger-700'
                        : 'bg-surface border-border-subtle text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Minus className="w-4 h-4" />
                    <span>نقصان</span>
                  </button>
                </div>
              </div>

              <Input
                ref={deltaInputRef}
                id="stock-delta-amount"
                type="number"
                inputMode="numeric"
                min={DELTA_MIN}
                max={DELTA_MAX}
                step={1}
                required
                dir="ltr"
                label="عدد الوحدات"
                helperText={`أدخل عددًا صحيحًا بين ${DELTA_MIN} و${DELTA_MAX}`}
                value={deltaAmount}
                onChange={(e) => setDeltaAmount(e.target.value)}
                disabled={isSubmitting}
              />
            </>
          ) : (
            <>
              <Input
                ref={setInputRef}
                id="stock-set-value"
                type="number"
                inputMode="numeric"
                min={SET_MIN}
                max={SET_MAX}
                step={1}
                required
                dir="ltr"
                label="الرصيد الجديد"
                helperText={`أدخل الرصيد الفعلي بعد الجرد (من ${SET_MIN} إلى ${SET_MAX})`}
                value={setValue}
                onChange={(e) => setSetValue(e.target.value)}
                disabled={isSubmitting}
              />

              {/* Before / After preview */}
              <div className="p-3.5 rounded-xl bg-app border border-border-subtle space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">الرصيد الحالي:</span>
                  <span className="font-bold text-ink">
                    {recorded ? formatUnits(item.unitsAvailable) : 'غير مسجّل'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">الرصيد الجديد:</span>
                  <span className="font-bold text-ink">
                    {isSetPreviewValid ? formatUnits(parsedSetPreview) : 'قيمة غير صالحة'}
                  </span>
                </div>
                {recorded && setDiff !== null && (
                  <div className="pt-1.5 border-t border-border-divider flex items-center justify-between">
                    <span className="text-ink-muted">الفرق:</span>
                    <span
                      className={`font-bold ${
                        setDiff > 0
                          ? 'text-secondary-700'
                          : setDiff < 0
                          ? 'text-danger-700'
                          : 'text-ink-muted'
                      }`}
                    >
                      <bdi dir="ltr">
                        {setDiff > 0 ? `+${setDiff}` : setDiff === 0 ? '0' : `${setDiff}`}
                      </bdi>
                    </span>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Reason field */}
          <div className="space-y-1.5">
            <label htmlFor="stock-reason-input" className="text-sm font-semibold text-ink block">
              {activeTab === 'set' ? (
                <>
                  سبب الجرد التصحيحي
                  <span className="text-primary-600 ms-1 font-bold">*</span>
                </>
              ) : (
                'السبب (اختياري)'
              )}
            </label>
            <textarea
              id="stock-reason-input"
              rows={2}
              maxLength={REASON_MAX}
              required={activeTab === 'set'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isSubmitting}
              placeholder={
                activeTab === 'set'
                  ? 'مثال: جرد دوري أو مطابقة السجل اليدوي...'
                  : 'مثال: استلام تبرع أو صرف لحالة مستعجلة...'
              }
              className="w-full p-3 rounded-xl bg-surface border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 text-sm text-ink placeholder:text-placeholder resize-none outline-none transition-all disabled:bg-surface-muted"
            />
            <div className="text-xs text-ink-helper text-end">
              {reason.length} / {REASON_MAX}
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
              variant="secondary"
              isLoading={isSubmitting}
              className="min-h-[44px]"
            >
              {isSubmitting ? 'جاري الحفظ...' : 'تأكيد التحديث'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
