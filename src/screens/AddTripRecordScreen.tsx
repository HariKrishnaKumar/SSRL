import React, { useMemo, useState } from 'react';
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
  formatVehicleNumberInput,
  generateRecordId,
  validateTripForm,
} from '../types/tripRecord';
import { ACTION } from '../config/keys';
import { computeVehicleSummary, submitAndVerifyTripRecord } from '../utils/sheets';

interface AddTripRecordScreenProps {
  resolvedTheme: 'light' | 'dark';
  latestRecords: SheetTripRecord[];
  sheetLoading: boolean;
  pendingCount: number;
  onRefreshSheet: () => void;
  onSheetUpdated: (rows: SheetTripRecord[]) => void;
  onOptimisticUpdate?: (
    payload: TripRecordPayload,
    status: 'syncing' | 'synced' | 'failed',
    error?: string
  ) => void;
  onQueueChanged: () => void;
  onOpenTheme: () => void;
  onBack: () => void;
  onOpenCommissionView: () => void;
  onOpenRecords: () => void;
  onOpenBulkEntry: () => void;
  initialVehicle?: string;
}

export const AddTripRecordScreen: React.FC<AddTripRecordScreenProps> = ({
  resolvedTheme,
  latestRecords,
  sheetLoading,
  pendingCount,
  onRefreshSheet,
  onSheetUpdated,
  onOptimisticUpdate,
  onQueueChanged,
  onOpenTheme,
  onBack,
  onOpenCommissionView,
  onOpenRecords,
  onOpenBulkEntry,
  initialVehicle,
}) => {
  const [form, setForm] = useState<TripFormState>(() => {
    const empty = createEmptyTripForm();
    return initialVehicle
      ? { ...empty, vehicle: formatVehicleNumberInput(initialVehicle) }
      : empty;
  });
  const [showErrors, setShowErrors] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [syncMessage, setSyncMessage] = useState('');
  const [syncError, setSyncError] = useState('');
  const [lastPayload, setLastPayload] = useState<TripRecordPayload | null>(null);

  const errors = useMemo(() => validateTripForm(form), [form]);
  const hasErrors = Object.keys(errors).length > 0;

  const vehicleSummary = useMemo(
    () => computeVehicleSummary(latestRecords, form.vehicle),
    [latestRecords, form.vehicle]
  );

  const runSubmit = async (payload: TripRecordPayload) => {
    setLastPayload(payload);
    setSyncState('sending');
    setSyncError('');
    setSyncMessage('Sending to Google Sheet...');
    onOptimisticUpdate?.(payload, 'syncing');

    const res = await submitAndVerifyTripRecord(payload, (msg) => setSyncMessage(msg));
    onQueueChanged();
    if (res.status === 'synced') {
      if (res.rows) onSheetUpdated(res.rows);
      else onRefreshSheet();
      onOptimisticUpdate?.(payload, 'synced');
      setSyncState('synced');
      setSyncMessage(`Saved as ${payload.recordId}`);
    } else {
      const reason = res.reason || 'Row not confirmed in sheet within 30 seconds.';
      onOptimisticUpdate?.(payload, 'failed', reason);
      setSyncState('failed');
      setSyncError(reason);
    }
  };

  const handleSave = async () => {
    if (syncState === 'sending') return;
    if (hasErrors) {
      setShowErrors(true);
      return;
    }
    const payload = formToTripPayload(form, generateRecordId(), ACTION.NEW);
    await runSubmit(payload);
  };

  const handleNewEntry = () => {
    setForm(createEmptyTripForm());
    setShowErrors(false);
    setSyncState('idle');
    setSyncMessage('');
    setSyncError('');
    setLastPayload(null);
  };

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
        onOpenCommission={onOpenCommissionView}
        maxWidthClass="md:max-w-3xl lg:max-w-5xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md flex-wrap">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background">
              Add trip record
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Required: Date, Vehicle, Party, Trip Amount, Commission. Empty optional fields save as &ldquo;nil&rdquo;.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <button
              type="button"
              onClick={onOpenCommissionView}
              className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              <span className="material-symbols-outlined text-[18px]">receipt_long</span>
              <span>Commission view</span>
            </button>
            <button
              type="button"
              onClick={onOpenBulkEntry}
              className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              <span className="material-symbols-outlined text-[18px]">playlist_add</span>
              <span>Bulk entry</span>
            </button>
          </div>
        </div>

        <TripRecordFormCards
          form={form}
          errors={errors}
          showErrors={showErrors}
          onChange={setForm}
          vehicleSummary={vehicleSummary}
          vehicleSummaryLoading={sheetLoading}
        />

        {syncState !== 'idle' && (
          <SyncFeedback
            state={syncState}
            statusMessage={syncMessage}
            errorReason={syncError}
            onRetry={lastPayload ? () => runSubmit(lastPayload) : undefined}
          />
        )}

        {/* Card 4: Save actions */}
        <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            {syncState === 'synced' && (
              <button
                type="button"
                onClick={handleNewEntry}
                className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                Add another trip
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={syncState === 'sending'}
            onClick={handleSave}
            className="min-h-[44px] px-gutter-xl rounded bg-primary hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]">
              {syncState === 'sending' ? 'sync' : 'save'}
            </span>
            <span>{syncState === 'sending' ? 'Saving...' : 'Save trip record'}</span>
          </button>
        </section>

        {showErrors && hasErrors && (
          <p
            role="alert"
            className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container text-center"
          >
            Please fill in all required fields highlighted above before saving.
          </p>
        )}
      </main>
    </div>
  );
};
