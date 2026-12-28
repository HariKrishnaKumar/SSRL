import React from 'react';
import { AppHeader } from '../components/AppHeader';
import { PendingRecordsSection } from '../components/PendingRecordsSection';
import { InvoiceDraft } from '../types/invoice';
import { PendingQueueItem } from '../types/tripRecord';
import { SubmitResult } from '../utils/sheets';
import { formatINR } from '../utils/format';

interface HomeScreenProps {
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onStartManual: () => void;
  onStartTripInvoice: () => void;
  onStartBulkEntry: () => void;
  onOpenRecords: () => void;
  onOpenCommission: () => void;
  onStartUpload: () => void;
  pendingCount: number;
  pendingQueue: PendingQueueItem[];
  onPushQueueItem: (
    item: PendingQueueItem,
    onStatus?: (msg: string) => void
  ) => Promise<SubmitResult>;
  onRemoveQueueItem: (queueId: string) => void;
  savedDraft: InvoiceDraft | null;
  onContinueDraft: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  resolvedTheme,
  onOpenTheme,
  onStartManual,
  onStartTripInvoice,
  onStartBulkEntry,
  onOpenRecords,
  onOpenCommission,
  onStartUpload,
  pendingCount,
  pendingQueue,
  onPushQueueItem,
  onRemoveQueueItem,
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
          pendingCount={pendingCount}
          onOpenRecords={onOpenRecords}
          onOpenCommission={onOpenCommission}
          maxWidthClass="md:max-w-3xl lg:max-w-5xl"
        />

        <main className="w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-section flex flex-col gap-gutter-xl">
          <div className="flex flex-col gap-gutter-sm">
            <h1
              className="font-headline text-headline-lg text-light-on-background dark:text-dark-on-background text-balance"
              data-design-text-token="headline-lg"
            >
              S.S.S.R.L Invoice Generator
            </h1>
            <p
              className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
              data-design-text-token="body-md"
            >
              Record trips to Google Sheets, view commission statements, or generate trip invoices.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {/* Main Button 1: Commission invoice (#02_manual_entry + commission view) */}
            <button
              type="button"
              onClick={onStartManual}
              data-component-id="card-interactive"
              data-component-type="card"
              data-component-variant="interactive"
              className="w-full text-left rounded-lg border border-primary bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary-hover transition-all duration-150 ease-out active:scale-[0.99] flex items-start gap-gutter-lg min-h-[112px]"
            >
              <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  receipt_long
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Commission invoice
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Add trip records to the sheet and open the commission invoice view.
                </p>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center shrink-0"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </button>

            {/* Main Button 2: Trip invoice (#06_verify_edit) */}
            <button
              type="button"
              onClick={onStartTripInvoice}
              data-component-id="card-interactive"
              data-component-type="card"
              data-component-variant="interactive"
              className="w-full text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary transition-all duration-150 ease-out active:scale-[0.99] flex items-start gap-gutter-lg min-h-[112px]"
            >
              <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  description
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Trip invoice
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Verify and edit details, preview the trip invoice, and export or print PDF.
                </p>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center shrink-0"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </button>

            {/* Bulk entry */}
            <button
              type="button"
              onClick={onStartBulkEntry}
              className="w-full text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary transition-all duration-150 ease-out active:scale-[0.99] flex items-start gap-gutter-lg min-h-[104px]"
            >
              <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  playlist_add
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Bulk entry
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Enter multiple trips on one scrolling screen and save all at once.
                </p>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center shrink-0"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </button>

            {/* Records */}
            <button
              type="button"
              onClick={onOpenRecords}
              className="w-full text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-sm hover:border-primary transition-all duration-150 ease-out active:scale-[0.99] flex items-start gap-gutter-lg min-h-[104px]"
            >
              <div className="w-12 h-12 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  table_rows
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                <div className="flex items-center gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Records
                  </h2>
                  {pendingCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-warning text-on-warning font-label text-label-sm tabular-nums">
                      {pendingCount} pending
                    </span>
                  )}
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Search, filter, sort, and edit saved trip records with Correction rows.
                </p>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant self-center shrink-0"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </button>

            {/* Upload handwritten invoice (preserved existing flow) */}
            <button
              type="button"
              onClick={onStartUpload}
              className="w-full text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm hover:border-primary transition-colors duration-state-change ease-state-change flex items-center gap-gutter-md"
            >
              <div className="w-10 h-10 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  image
                </span>
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                  Upload handwritten invoice
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Photo to AI prompt handoff flow
                </span>
              </div>
              <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                chevron_right
              </span>
            </button>

            {savedDraft && (
              <button
                type="button"
                onClick={onContinueDraft}
                className="w-full text-left rounded-lg border border-primary/60 bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm hover:border-primary transition-colors duration-state-change ease-state-change flex items-center gap-gutter-md"
              >
                <div className="w-10 h-10 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    edit_note
                  </span>
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Continue saved draft
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                    {(savedDraft.invoiceNumber || 'Untitled') +
                      (savedDraft.customerName ? ` · ${savedDraft.customerName}` : '') +
                      ` · ${formatINR(savedDraft.total)}`}
                  </span>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  chevron_right
                </span>
              </button>
            )}
          </div>

          <PendingRecordsSection
            variant="home"
            pendingQueue={pendingQueue}
            onPushItem={onPushQueueItem}
            onRemoveItem={onRemoveQueueItem}
          />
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
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Static PWA · Google Sheets sync with offline queue.
        </p>
      </footer>
    </div>
  );
};
