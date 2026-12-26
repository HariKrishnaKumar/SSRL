import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, label }) => {
  return (
    <label className="min-h-[44px] inline-flex items-center gap-gutter-sm cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-state-change ease-state-change ${
          checked
            ? 'bg-primary'
            : 'bg-light-outline-variant dark:bg-dark-outline-variant'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-light-surface shadow-sm transition-transform duration-state-change ease-state-change ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
      <span
        className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
        data-design-text-token="body-md"
      >
        {label}
      </span>
    </label>
  );
};
