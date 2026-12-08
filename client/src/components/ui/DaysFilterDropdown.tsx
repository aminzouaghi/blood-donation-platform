import { useEffect, useRef, useState, type FC } from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';

export type DaysFilterValue = '3' | '7' | '30' | 'ALL';

export const DAYS_FILTER_OPTIONS: readonly { id: DaysFilterValue; label: string }[] = [
  { id: '3', label: 'آخر 3 أيام' },
  { id: '7', label: 'آخر 7 أيام' },
  { id: '30', label: 'آخر 30 يوماً' },
  { id: 'ALL', label: 'كل الأوقات' },
] as const;

interface DaysFilterDropdownProps {
  value: DaysFilterValue;
  onChange: (value: DaysFilterValue) => void;
}

export const DaysFilterDropdown: FC<DaysFilterDropdownProps> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const activeLabel =
    DAYS_FILTER_OPTIONS.find((opt) => opt.id === value)?.label ?? 'آخر 3 أيام';

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="تصفية حسب النطاق الزمني"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/25 ${
          isOpen
            ? 'bg-surface border-primary-600 text-ink shadow-sm ring-2 ring-primary-500/15'
            : 'bg-app border-border-subtle text-ink hover:bg-surface hover:border-slate-300'
        }`}
      >
        <Calendar className="w-4 h-4 text-primary-700 shrink-0" />
        <span>{activeLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-primary-700' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="النطاق الزمني"
          className="absolute end-0 mt-2 w-48 rounded-2xl bg-surface border border-border-subtle shadow-card p-1.5 z-30 animate-in fade-in duration-100"
        >
          {DAYS_FILTER_OPTIONS.map((opt) => {
            const isSelected = opt.id === value;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.id);
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors text-start ${
                  isSelected
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-ink hover:bg-app'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-primary-700 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
