import React from 'react';
import { AppHeader } from '../components/AppHeader';
import { InvoiceDraft } from '../types/invoice';
import { formatINR } from '../utils/format';

interface HomeScreenProps {
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onStartManual: () => void;
  onStartUpload: () => void;
  savedDraft: InvoiceDraft | null;
  onContinueDraft: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  resolvedTheme,
  onOpenTheme,
  onStartManual,
  onStartUpload,
  savedDraft,
  onContinueDraft,
  canInstall,
  onInstallApp,
}) => {
  return (
    <div className="min-h-screen flex flex-col justify-between max-w-md md:max-w-none mx-auto">
      <div>
        <AppHeader
          activeStep={0}
          resolvedTheme={resolvedTheme}
          onOpenTheme={onOpenTheme}
          maxWidthClass="md:max-w-3xl lg:max-w-5xl"
        />

        <main className="w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-section flex flex-col gap-gutter-xl">
          <div className="flex flex-col gap-gutter-sm">
            <h1
              className="font-headline text-headline-lg text-light-on-background dark:text-dark-on-background text-balance"
              data-design-text-token="headline-lg"
            >
              Create an invoice
            </h1>
            <p
              className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
              data-design-text-token="body-md"
            >
              Choose how you want to enter the transport invoice details.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {savedDraft && (
              <button
                type="button"
                onClick={onContinueDraft}
                data-component-id="card-interactive"
                data-component-type="card"
                data-component-variant="interactive"
                className="w-full md:col-span-2 text-left rounded-lg border border-primary bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary-hover transition-colors duration-state-change ease-state-change flex items-start gap-gutter-lg min-h-[112px]"
              >
                <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    description
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                  <h2
                    className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                    data-design-text-token="title-md"
                  >
                    Continue saved draft
                  </h2>
                  <p
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate"
                    data-design-text-token="body-sm"
                  >
                    {(savedDraft.invoiceNumber || 'Untitled') +
                      (savedDraft.customerName ? ` · ${savedDraft.customerName}` : '') +
                      ` · ${formatINR(savedDraft.total)}`}
                  </p>
                  <span className="font-label text-label-sm text-light-on-primary-container dark:text-primary capitalize">
                    Status: {savedDraft.status}
                  </span>
                </div>
                <span
                  className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onStartManual}
              data-component-id="card-interactive"
              data-component-type="card"
              data-component-variant="interactive"
              className="w-full text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary transition-colors duration-state-change ease-state-change flex items-start gap-gutter-lg min-h-[112px]"
            >
              <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  edit
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1">
                <h2
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                  data-design-text-token="title-md"
                >
                  Enter manually
                </h2>
                <p
                  className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  data-design-text-token="body-sm"
                >
                  Type invoice number, vehicle trips, rates, and optional GST directly.
                </p>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </button>

            <button
              type="button"
              onClick={onStartUpload}
              data-component-id="card-interactive"
              data-component-type="card"
              data-component-variant="interactive"
              className="w-full text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary transition-colors duration-state-change ease-state-change flex items-start gap-gutter-lg min-h-[112px]"
            >
              <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  image
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1">
                <h2
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                  data-design-text-token="title-md"
                >
                  Upload handwritten invoice
                </h2>
                <p
                  className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  data-design-text-token="body-sm"
                >
                  Capture or select a trip sheet photo and extract rows with your AI app.
                </p>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </button>
          </div>
        </main>
      </div>

      <footer className="w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col items-center gap-gutter-md text-center">
        {canInstall && (
          <button
            type="button"
            onClick={onInstallApp}
            className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Install app</span>
          </button>
        )}
        <p
          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
          data-design-text-token="body-sm"
        >
          One active draft. No invoice archive or cloud storage.
        </p>
      </footer>
    </div>
  );
};
