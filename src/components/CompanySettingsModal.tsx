import React, { useEffect, useState } from 'react';
import { CompanySettings, DEFAULT_COMPANY_SETTINGS } from '../types/invoice';

interface CompanySettingsModalProps {
  open: boolean;
  settings: CompanySettings;
  onSave: (next: CompanySettings) => void;
  onClose: () => void;
}

export const CompanySettingsModal: React.FC<CompanySettingsModalProps> = ({
  open,
  settings,
  onSave,
  onClose,
}) => {
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);

  useEffect(() => {
    if (open) {
      setCompanyName(settings.companyName);
      setAddress(settings.address);
      setPhone(settings.phone);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      companyName: companyName.trim() || DEFAULT_COMPANY_SETTINGS.companyName,
      address: address.trim() || DEFAULT_COMPANY_SETTINGS.address,
      phone: phone.trim() || DEFAULT_COMPANY_SETTINGS.phone,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-light-on-background/45 dark:bg-dark-background/75 z-40 flex items-end md:items-center justify-center md:p-page-margin print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-t-lg md:rounded-lg border-t md:border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto mb-gutter-xs md:hidden" />
        <header className="flex items-center justify-between">
          <h2
            id="settings-title"
            className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            data-design-text-token="title-lg"
          >
            Company settings
          </h2>
          <button
            type="button"
            onClick={() => {
              setCompanyName(DEFAULT_COMPANY_SETTINGS.companyName);
              setAddress(DEFAULT_COMPANY_SETTINGS.address);
              setPhone(DEFAULT_COMPANY_SETTINGS.phone);
            }}
            className="font-label text-label-md text-light-on-primary-container dark:text-primary hover:underline"
          >
            Reset defaults
          </button>
        </header>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Company name
          </span>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Address
          </span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Phone
          </span>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md tabular-nums px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </label>

        <footer className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-gutter-md rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg"
          >
            Save
          </button>
        </footer>
      </form>
    </div>
  );
};
