import { useState, useEffect, type FC } from 'react';
import { CheckCircle2, PackagePlus, Stethoscope, X } from 'lucide-react';
import type { OrgResponseListItem, ReceiptDisposition } from '../../types/orgResponse';
import { formatUnits } from '../../lib/formatters';
import { BloodTypeLabel, Button, ModalPortal } from '../ui';

interface ConfirmReceiptDialogProps {
  isOpen: boolean;
  item: OrgResponseListItem | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (disposition: ReceiptDisposition) => void;
}

export const ConfirmReceiptDialog: FC<ConfirmReceiptDialogProps> = ({
  isOpen,
  item,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  const [disposition, setDisposition] = useState<ReceiptDisposition>('DIRECT_USE');

  useEffect(() => {
    if (isOpen) {
      setDisposition('DIRECT_USE');
    }
  }, [isOpen, item?.responseId]);

  if (!isOpen || !item) return null;

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-receipt-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isSubmitting) {
            onClose();
          }
        }}
      >
        <div
          className="w-full max-w-md bg-surface rounded-3xl border border-border-subtle shadow-card overflow-hidden"
          dir="rtl"
        >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-divider flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 id="confirm-receipt-title" className="text-base font-bold text-ink">
                تأكيد الاستلام الفعلي
              </h3>
              <p className="text-xs text-ink-muted">
                اختر وجهة الوحدات المستلمة قبل إتمام العملية
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-app transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary */}
        <div className="p-6 space-y-5">
          <div className="p-3.5 rounded-2xl bg-app border border-border-subtle flex items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 min-w-0">
              <span className="text-ink-helper block">المؤسسة المرسلة</span>
              <span className="font-bold text-ink truncate block">
                <bdi dir="auto">{item.organizationName}</bdi>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <BloodTypeLabel value={item.bloodType} size="sm" />
              <span className="font-bold text-ink">{formatUnits(item.unitsOffered)}</span>
            </div>
          </div>

          {/* Disposition Options */}
          <div role="radiogroup" aria-label="وجهة الوحدات المستلمة" className="space-y-3">
            <button
              type="button"
              role="radio"
              aria-checked={disposition === 'DIRECT_USE'}
              disabled={isSubmitting}
              onClick={() => setDisposition('DIRECT_USE')}
              className={`w-full p-4 rounded-2xl border text-start flex items-start gap-3 transition-all ${
                disposition === 'DIRECT_USE'
                  ? 'bg-primary-50/60 border-primary-600 ring-1 ring-primary-600'
                  : 'bg-surface border-border-subtle hover:bg-app'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  disposition === 'DIRECT_USE'
                    ? 'bg-primary-700 text-white'
                    : 'bg-surface-muted text-ink-muted'
                }`}
              >
                <Stethoscope className="w-4 h-4" />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">للاستهلاك المباشر</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface border border-border-subtle text-ink-muted">
                    افتراضي
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  تُوجه الوحدات مباشرةً للمريض أو القسم الطبي ولا تُضاف إلى مخزون المؤسسة القابل للتوزيع.
                </p>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={disposition === 'ADD_TO_STOCK'}
              disabled={isSubmitting}
              onClick={() => setDisposition('ADD_TO_STOCK')}
              className={`w-full p-4 rounded-2xl border text-start flex items-start gap-3 transition-all ${
                disposition === 'ADD_TO_STOCK'
                  ? 'bg-secondary-50/70 border-secondary-700 ring-1 ring-secondary-700'
                  : 'bg-surface border-border-subtle hover:bg-app'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  disposition === 'ADD_TO_STOCK'
                    ? 'bg-secondary-700 text-white'
                    : 'bg-surface-muted text-ink-muted'
                }`}
              >
                <PackagePlus className="w-4 h-4" />
              </div>
              <div className="flex-1 space-y-1">
                <span className="text-sm font-bold text-ink block">
                  إضافة إلى مخزون المؤسسة (للتخزين)
                </span>
                <p className="text-xs text-ink-muted leading-relaxed">
                  تُضاف الوحدات المستلمة تلقائياً إلى رصيد نفس الفصيلة في مخزون مؤسستكم.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-app border-t border-border-divider flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isSubmitting}
            onClick={onClose}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            onClick={() => onConfirm(disposition)}
            icon={<CheckCircle2 className="w-4 h-4" />}
          >
            {isSubmitting ? 'جاري التأكيد...' : 'تأكيد الاستلام'}
          </Button>
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};
