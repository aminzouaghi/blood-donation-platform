import {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useId,
  useCallback,
  type FC,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Check, ChevronDown, MapPin, Search, X } from 'lucide-react';
import type { Wilaya } from '../../types/auth';
import { filterAndSortWilayas } from '../../lib/wilayaSearch';

export interface WilayaSelectProps {
  value: number | string;
  onChange: (value: number | '') => void;
  options: Wilaya[];
  id?: string;
  labelledBy?: string;
  error?: string | null;
  disabled?: boolean;
  required?: boolean;
  accent?: 'primary' | 'secondary';
  placeholder?: string;
  className?: string;
}

interface PopupPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

const POPUP_GAP = 4;
const VIEWPORT_MARGIN = 8;
const ESTIMATED_POPUP_HEIGHT = 334; // ~56px search header + 242px (5.5 rows) + 36px footer

function formatWilayaCount(count: number): string {
  if (count <= 0) return '0 نتائج';
  if (count === 1) return 'ولاية واحدة';
  if (count === 2) return 'ولايتان';
  if (count >= 3 && count <= 10) return `${count} ولايات`;
  return `${count} ولاية`;
}

export const WilayaSelect: FC<WilayaSelectProps> = ({
  value,
  onChange,
  options,
  id,
  labelledBy,
  error,
  disabled = false,
  required = false,
  accent = 'primary',
  placeholder = 'اختر الولاية',
  className = '',
}) => {
  const generatedId = useId();
  const triggerId = id || generatedId;
  const valueId = `${triggerId}-value`;
  const listboxId = `${triggerId}-listbox`;
  const errorId = `${triggerId}-error`;
  const getOptionId = (code: number) => `${triggerId}-option-${code}`;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<PopupPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const shouldScrollActiveRef = useRef(false);

  const selectedCode = useMemo(() => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }, [value]);

  const selectedOption = useMemo(() => {
    if (selectedCode === null) return null;
    return options.find((w) => w.code === selectedCode) ?? null;
  }, [options, selectedCode]);

  const filteredOptions = useMemo(
    () => filterAndSortWilayas(options, query),
    [options, query]
  );

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - POPUP_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - POPUP_GAP - VIEWPORT_MARGIN;
    const neededHeight = popupRef.current?.offsetHeight || ESTIMATED_POPUP_HEIGHT;

    const openAbove = spaceBelow < neededHeight && spaceAbove > spaceBelow;
    const availableSpace = Math.max(180, openAbove ? spaceAbove : spaceBelow);

    if (openAbove) {
      setPosition({
        bottom: window.innerHeight - rect.top + POPUP_GAP,
        left: rect.left,
        width: rect.width,
        maxHeight: availableSpace,
        placement: 'top',
      });
    } else {
      setPosition({
        top: rect.bottom + POPUP_GAP,
        left: rect.left,
        width: rect.width,
        maxHeight: availableSpace,
        placement: 'bottom',
      });
    }
  }, []);

  const openDropdown = useCallback(() => {
    if (disabled) return;
    setQuery('');
    const initialIndex =
      selectedCode !== null
        ? options.findIndex((w) => w.code === selectedCode)
        : options.length > 0
        ? 0
        : -1;
    setActiveIndex(initialIndex >= 0 ? initialIndex : options.length > 0 ? 0 : -1);
    updatePosition();
    setIsOpen(true);
  }, [disabled, options, selectedCode, updatePosition]);

  const closeDropdown = useCallback((returnFocus = false) => {
    setIsOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const selectOption = useCallback(
    (wilaya: Wilaya) => {
      onChange(wilaya.code);
      closeDropdown(true);
    },
    [onChange, closeDropdown]
  );

  // Measure and position popup accurately after it renders, then scroll & focus
  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, filteredOptions.length, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    const rafId = requestAnimationFrame(() => {
      if (!isCoarsePointer) {
        searchInputRef.current?.focus({ preventScroll: true });
      }
      if (selectedCode !== null) {
        const selectedEl = optionRefs.current.get(selectedCode);
        selectedEl?.scrollIntoView({ block: 'nearest' });
      }
    });

    return () => cancelAnimationFrame(rafId);
  }, [isOpen, selectedCode]);

  // Keep keyboard-active item visible
  useEffect(() => {
    if (!isOpen || !shouldScrollActiveRef.current) return;
    shouldScrollActiveRef.current = false;

    const activeItem = filteredOptions[activeIndex];
    if (!activeItem) return;
    const el = optionRefs.current.get(activeItem.code);
    el?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex, filteredOptions]);

  // Close on outside pointer down; reposition on scroll/resize
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popupRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  const handleOpenNavigationKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      shouldScrollActiveRef.current = true;
      setActiveIndex((prev) => (prev < 0 ? 0 : (prev + 1) % filteredOptions.length));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      shouldScrollActiveRef.current = true;
      setActiveIndex((prev) =>
        prev < 0 ? filteredOptions.length - 1 : (prev - 1 + filteredOptions.length) % filteredOptions.length
      );
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      shouldScrollActiveRef.current = true;
      setActiveIndex(0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      shouldScrollActiveRef.current = true;
      setActiveIndex(filteredOptions.length - 1);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const targetOption = filteredOptions[activeIndex];
      if (targetOption) {
        selectOption(targetOption);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      closeDropdown(true);
      return;
    }

    if (e.key === 'Tab') {
      if (document.activeElement === searchInputRef.current) {
        triggerRef.current?.focus();
        if (e.shiftKey) {
          e.preventDefault();
        }
      }
      setIsOpen(false);
    }
  };

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    handleOpenNavigationKey(e);
  };

  const activeOption =
    activeIndex >= 0 && activeIndex < filteredOptions.length
      ? filteredOptions[activeIndex]
      : undefined;

  const accentStyles =
    accent === 'secondary'
      ? {
          triggerFocus:
            'focus-visible:border-secondary-700 focus-visible:ring-2 focus-visible:ring-secondary-500/20',
          triggerOpen: 'border-secondary-700 ring-2 ring-secondary-500/20',
          searchFocus:
            'focus:border-secondary-700 focus:ring-2 focus:ring-secondary-500/20',
          optionSelected: 'bg-secondary-50 text-secondary-700 font-semibold',
          optionSelectedActiveRing: 'ring-1 ring-inset ring-secondary-200',
          checkIcon: 'text-secondary-700',
        }
      : {
          triggerFocus:
            'focus-visible:border-primary-600 focus-visible:ring-2 focus-visible:ring-primary-500/20',
          triggerOpen: 'border-primary-600 ring-2 ring-primary-500/20',
          searchFocus:
            'focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20',
          optionSelected: 'bg-primary-50 text-primary-700 font-semibold',
          optionSelectedActiveRing: 'ring-1 ring-inset ring-primary-200',
          checkIcon: 'text-primary-700',
        };

  const triggerBorderClass = error
    ? 'border-danger-500 focus-visible:border-danger-600 focus-visible:ring-2 focus-visible:ring-danger-500/20'
    : isOpen
    ? accentStyles.triggerOpen
    : `border-border-subtle ${accentStyles.triggerFocus}`;

  const popupElement =
    isOpen && position && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popupRef}
            dir="rtl"
            style={{
              position: 'fixed',
              left: `${position.left}px`,
              width: `${position.width}px`,
              top: position.top !== undefined ? `${position.top}px` : undefined,
              bottom: position.bottom !== undefined ? `${position.bottom}px` : undefined,
              maxHeight: `${position.maxHeight}px`,
            }}
            className="z-[60] flex flex-col rounded-xl bg-surface border border-border-subtle shadow-elevated overflow-hidden wilaya-popover-enter"
          >
            {/* Search Header */}
            <div className="p-2 border-b border-border-divider bg-surface shrink-0">
              <div className="relative flex items-center">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-ink-muted absolute start-3 pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    const nextQuery = e.target.value;
                    setQuery(nextQuery);
                    const nextFiltered = filterAndSortWilayas(options, nextQuery);
                    setActiveIndex(nextFiltered.length > 0 ? 0 : -1);
                  }}
                  onKeyDown={handleOpenNavigationKey}
                  placeholder="ابحث عن ولاية..."
                  aria-label="ابحث عن ولاية"
                  aria-controls={listboxId}
                  aria-activedescendant={
                    activeOption ? getOptionId(activeOption.code) : undefined
                  }
                  autoComplete="off"
                  className={`w-full min-h-[40px] ps-9 ${
                    query ? 'pe-8' : 'pe-3'
                  } py-1.5 text-sm rounded-lg bg-app text-ink placeholder:text-ink-helper border border-border-subtle outline-none transition-colors duration-150 motion-reduce:transition-none ${accentStyles.searchFocus}`}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setActiveIndex(options.length > 0 ? 0 : -1);
                      searchInputRef.current?.focus();
                    }}
                    aria-label="مسح البحث"
                    className="absolute end-1.5 p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors motion-reduce:transition-none"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Listbox (5.5 rows visible = 242px) */}
            <div
              id={listboxId}
              role="listbox"
              aria-labelledby={labelledBy}
              className="flex-1 min-h-0 max-h-[242px] overflow-y-auto wilaya-listbox-scroll"
            >
              {filteredOptions.length === 0 ? (
                <div className="py-6 px-4 text-center text-sm text-ink-muted">
                  لا توجد ولاية بهذا الاسم
                </div>
              ) : (
                filteredOptions.map((wilaya, index) => {
                  const isSelected = selectedCode === wilaya.code;
                  const isActive = index === activeIndex;

                  let rowClass = 'bg-transparent text-ink hover:bg-slate-50';
                  if (isSelected) {
                    rowClass = `${accentStyles.optionSelected} ${
                      isActive ? accentStyles.optionSelectedActiveRing : ''
                    }`;
                  } else if (isActive) {
                    rowClass = 'bg-slate-100 text-ink';
                  }

                  return (
                    <div
                      key={wilaya.code}
                      id={getOptionId(wilaya.code)}
                      ref={(el) => {
                        if (el) {
                          optionRefs.current.set(wilaya.code, el);
                        } else {
                          optionRefs.current.delete(wilaya.code);
                        }
                      }}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(e) => {
                        // Keep focus management deterministic on click
                        e.preventDefault();
                      }}
                      onClick={() => selectOption(wilaya)}
                      className={`min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-sm cursor-pointer select-none transition-colors duration-100 motion-reduce:transition-none ${rowClass}`}
                    >
                      <span className="truncate">
                        {wilaya.code} - {wilaya.nameAr}
                      </span>
                      {isSelected && (
                        <Check
                          aria-hidden="true"
                          className={`w-4 h-4 shrink-0 ${accentStyles.checkIcon}`}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Fixed Footer */}
            <div className="px-3.5 py-1.5 border-t border-border-divider bg-app text-xs font-medium text-ink-muted shrink-0 flex items-center justify-between">
              <span>{formatWilayaCount(filteredOptions.length)}</span>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      <div className="relative flex items-center">
        <div
          aria-hidden="true"
          className="absolute start-3.5 pointer-events-none text-ink-muted flex items-center justify-center"
        >
          <MapPin className="w-4 h-4" />
        </div>

        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : undefined}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          disabled={disabled}
          onClick={() => {
            if (isOpen) {
              closeDropdown(false);
            } else {
              openDropdown();
            }
          }}
          onKeyDown={handleTriggerKeyDown}
          className={`w-full min-h-[44px] ps-10 pe-10 py-2.5 text-sm text-start rounded-xl bg-surface border outline-none transition-all duration-150 ease-in-out motion-reduce:transition-none flex items-center justify-between cursor-pointer disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed ${triggerBorderClass}`}
        >
          <span
            id={valueId}
            className={`truncate ${
              selectedOption ? 'text-ink font-normal' : 'text-ink-helper'
            }`}
          >
            {selectedOption
              ? `${selectedOption.code} - ${selectedOption.nameAr}`
              : placeholder}
          </span>
        </button>

        <div
          aria-hidden="true"
          className="absolute end-3.5 pointer-events-none text-ink-muted flex items-center justify-center"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 motion-reduce:transition-none ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </div>

      {error && (
        <p
          id={errorId}
          className="flex items-center gap-1.5 text-xs font-medium text-danger-700 mt-0.5"
        >
          <AlertCircle aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-danger-500" />
          <span>{error}</span>
        </p>
      )}

      {popupElement}
    </div>
  );
};
