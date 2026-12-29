import React, { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { TripRecordFormCards } from '../components/TripRecordFormCards';
import { SyncFeedback } from '../components/SyncFeedback';
import {
  SheetTripRecord,
  SyncState,
  TripFormState,
  TripRecordPayload,
  createEmptyTripForm,
  formToTripPayload,
  generateRecordId,
  validateTripForm,
} from '../types/tripRecord';
import { ACTION } from '../config/keys';
import { submitAndVerifyTripRecord } from '../utils/sheets';

interface BulkEntryScreenProps {
  resolvedTheme: 'light' | 'dark';
  pendingCount: number;
  onSheetUpdated: (rows: SheetTripRecord[]) => void;
  onOptimisticUpdate?: (
    payload: TripRecordPayload,
    status: 'syncing' | 'synced' | 'failed',
    error?: string
  ) => void;
  onQueueChanged: () => void;
  onOpenTheme: () => void;
  onBack: () => void;
  onOpenRecords: () => void;
  onOpenCommission: () => void;
}

interface RowSyncStatus {
  state: SyncState;
  message?: string;
  error?: string;
  payload?: TripRecordPayload;
}

export const BulkEntryScreen: React.FC<BulkEntryScreenProps> = ({
  resolvedTheme,
  pendingCount,
  onSheetUpdated,
  onOptimisticUpdate,
  onQueueChanged,
  onOpenTheme,
  onBack,
  onOpenRecords,
  onOpenCommission,
}) => {
  const [rows, setRows] = useState<TripFormState[]>(() => [
    createEmptyTripForm(),
    createEmptyTripForm(),
  ]);
  const [statuses, setStatuses] = useState<Record<string, RowSyncStatus>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [savingAll, setSavingAll] = useState(false);

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyTripForm()]);
  };

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
    setStatuses((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const updateRow = (id: string, updater: (prev: TripFormState) => TripFormState) => {
    setRows((prev) => prev.map((r) => (r.id === id ? updater(r) : r)));
  };

  const submitOneRow = async (row: TripFormState, existingPayload?: TripRecordPayload) => {
    const payload = existingPayload || formToTripPayload(row, generateRecordId(), ACTION.NEW);
    setStatuses((prev) => ({
      ...prev,
      [row.id]: { state: 'sending', message: 'Sending...', payload },
    }));
    onOptimisticUpdate?.(payload, 'syncing');
    const res = await submitAndVerifyTripRecord(payload, (msg) =>
      setStatuses((prev) => ({
        ...prev,
        [row.id]: { state: 'sending', message: msg, payload },
      }))
    );
    onQueueChanged();
    if (res.status === 'synced') {
      if (res.rows) onSheetUpdated(res.rows);
      onOptimisticUpdate?.(payload, 'synced');
      setStatuses((prev) => ({
        ...prev,
        [row.id]: { state: 'synced', message: `Saved (${payload.recordId})`, payload },
      }));
    } else {
      const reason = res.reason || 'Could not confirm row in sheet.';
      onOptimisticUpdate?.(payload, 'failed', reason);
      setStatuses((prev) => ({
        ...prev,
        [row.id]: {
          state: 'failed',
          error: reason,
          payload,
        },
      }));
    }
  };

  const handleSaveAll = async () => {
    if (savingAll) return;
    const pendingRows = rows.filter((r) => statuses[r.id]?.state !== 'synced');
    const anyInvalid = pendingRows.some((r) => Object.keys(validateTripForm(r)).length > 0);
    if (anyInvalid) {
      setShowErrors(true);
      return;
    }

    setSavingAll(true);
    for (const row of pendingRows) {
      await submitOneRow(row, statuses[row.id]?.payload);
    }
    setSavingAll(false);
  };

  const syncedCount = rows.filter((r) => statuses[r.id]?.state === 'synced').length;

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeStep={0}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back to home"
        onOpenTheme={onOpenTheme}
        pendingCount={pendingCount}
        onOpenRecords={onOpenRecords}
        onOpenCommission={onOpenCommission}
        maxWidthClass="md:max-w-3xl lg:max-w-6xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-6xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-28 flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md flex-wrap">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background">
              Bulk entry
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Add multiple trips and save all as New records. {syncedCount} of {rows.length} synced.
            </p>
          </div>
          <button
            type="button"
            onClick={addRow}
            className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            <span>Add trip row</span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-lg">
          {rows.map((row, idx) => {
            const errs = validateTripForm(row);
            const st = statuses[row.id] || { state: 'idle' as SyncState };
            return (
              <div
                key={row.id}
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
              >
                <div className="flex items-center justify-between gap-gutter-sm flex-wrap pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Trip #{idx + 1}
                    </span>
                    {st.state !== 'idle' && (
                      <SyncFeedback
                        compact
                        state={st.state}
                        statusMessage={st.message}
                        errorReason={st.error}
                        onRetry={
                          st.state === 'failed'
                            ? () => submitOneRow(row, st.payload)
                            : undefined
                        }
                      />
                    )}
                  </div>

                  {rows.length > 1 && st.state !== 'sending' && (
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      aria-label={`Remove trip ${idx + 1}`}
                      className="min-h-[36px] px-gutter-sm rounded text-error hover:bg-light-error-container dark:hover:bg-dark-error-container font-label text-label-md inline-flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <TripRecordFormCards
                  compact
                  form={row}
                  errors={errs}
                  showErrors={showErrors}
                  onChange={(updater) => updateRow(row.id, updater)}
                />
              </div>
            );
          })}
        </div>

        <div className="ssrl-safe-bottom sticky bottom-0 z-20 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur p-gutter-md shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={addRow}
            className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add another row</span>
          </button>

          <button
            type="button"
            disabled={savingAll}
            onClick={handleSaveAll}
            className="min-h-[44px] px-gutter-xl rounded bg-primary hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[20px]">
              {savingAll ? 'sync' : 'done_all'}
            </span>
            <span>{savingAll ? 'Saving all...' : `Save all (${rows.length - syncedCount})`}</span>
          </button>
        </div>
      </main>
    </div>
  );
};
