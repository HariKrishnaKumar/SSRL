import React, { useEffect } from 'react';
import { ThemeMode } from '../types/invoice';

interface ThemeMenuModalProps {
  open: boolean;
  currentMode: ThemeMode;
  onSelect: (mode: ThemeMode) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

const OPTIONS: { mode: ThemeMode; label: string; icon: string }[] = [
  { mode: 'light', label: 'Light', icon: 'light_mode' },
  { mode: 'dark', label: 'Dark', icon: 'dark_mode' },
  { mode: 'system', label: 'System Default', icon: 'settings_brightness' },
];

export const ThemeMenuModal: React.FC<ThemeMenuModalProps> = ({
  open,
  currentMode,
  onSelect,
  onOpenSettings,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ssrl-fade-enter fixed inset-0 bg-light-on-background/40 dark:bg-dark-background/70 z-30 flex items-end md:items-center justify-center md:p-page-margin print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Theme menu"
        className="ssrl-sheet-enter w-full max-w-md rounded-t-lg md:rounded-lg border-t md:border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto mb-gutter-xs md:hidden" />
        <h2
          className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
          data-design-text-token="title-lg"
        >
          Theme
        </h2>

        <div className="flex flex-col gap-gutter-xs">
          {OPTIONS.map((opt) => {
            const active = currentMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => {
                  onSelect(opt.mode);
                  onClose();
                }}
                className={
                  active
                    ? 'min-h-[48px] w-full px-gutter-md rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-between transition-colors duration-state-change ease-state-change'
                    : 'min-h-[48px] w-full px-gutter-md rounded text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container flex items-center justify-between transition-colors duration-state-change ease-state-change'
                }
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {opt.icon}
                  </span>
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    {opt.label}
                  </span>
                </span>
                {active && (
                  <span
                    className="material-symbols-outlined text-[20px] text-light-on-primary-container dark:text-primary"
                    aria-hidden="true"
                  >
                    check
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="min-h-[48px] w-full px-gutter-md rounded text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container flex items-center justify-between transition-colors duration-state-change ease-state-change"
          >
            <span className="flex items-center gap-gutter-md">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                settings
              </span>
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Settings (Company details)
              </span>
            </span>
            <span
              className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              aria-hidden="true"
            >
              chevron_right
            </span>
          </button>
        </div>
      </section>
    </div>
  );
};
