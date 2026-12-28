import React, { useRef } from 'react';
import { parseDDMMYYYYToMs } from '../types/tripRecord';

interface DateInputFieldProps {
  label: string;
  value: string; // DD/MM/YYYY
  onChange: (nextDisplay: string) => void;
  placeholder?: string;
  invalid?: boolean;
}

function displayToIso(display: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((display || '').trim());
  if (!m) return '';
  if (parseDDMMYYYYToMs(display) === null) return '';
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function isoToDisplayLocal(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (!m) return '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/**
 * Dual-input date field: users can either type DD/MM/YYYY manually OR pick via the native
 * calendar selector. Both inputs stay perfectly in sync.
 */
export const DateInputField: React.FC<DateInputFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'DD/MM/YYYY',
  invalid = false,
}) => {
  const isoVal = displayToIso(value);
  const pickerRef = useRef<HTMLInputElement>(null);

  const openPicker = () => {
    const el = pickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    el.focus();
    el.click();
  };

  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {label}
      </span>
      <div className="flex items-center gap-1">
        <input
          type="text"
          aria-label={label}
          value={value}
          placeholder={placeholder}
          aria-invalid={invalid}
          onChange={(e) => onChange(e.target.value)}
          className={`min-h-[40px] min-w-0 flex-1 rounded border ${
            invalid
              ? 'border-2 border-error'
              : 'border-light-outline-variant dark:border-dark-outline-variant'
          } bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
        />
        <div className="relative shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={openPicker}
            aria-label={`Open ${label} calendar`}
            className="min-h-[40px] w-10 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center hover:border-primary"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              calendar_month
            </span>
          </button>
          <input
            ref={pickerRef}
            type="date"
            aria-label={`${label} calendar`}
            value={isoVal}
            onChange={(e) => {
              const disp = isoToDisplayLocal(e.target.value);
              onChange(disp);
            }}
            className="sr-only"
          />
        </div>
      </div>
    </div>
  );
};
