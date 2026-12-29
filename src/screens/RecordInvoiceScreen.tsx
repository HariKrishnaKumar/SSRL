import React, { useEffect, useMemo, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { InvoiceSheet } from '../components/InvoiceSheet';
import { TripRecordFormCards } from '../components/TripRecordFormCards';
import { SyncFeedback } from '../components/SyncFeedback';
import {
  CompanySettings,
  InvoiceDraft,
  createEmptyDraft,
} from '../types/invoice';
import {
  SheetTripRecord,
  SyncState,
  TripFormState,
  TripRecordPayload,
  computeTripFormTotals,
  formToTripPayload,
  normalizeVehicleKey,
  parseDDMMYYYYToMs,
  sheetRecordToForm,
  validateTripForm,
} from '../types/tripRecord';
import { ACTION, SHEET } from '../config/keys';
import { submitAndVerifyTripRecord } from '../utils/sheets';

interface RecordInvoiceScreenProps {
  record: SheetTripRecord;
  companySettings: CompanySettings;
  resolvedTheme: 'light' | 'dark';
  pendingCount: number;
  onOpenTheme: () => void;
  onBackToRecords: () => void;
  onGoHome: () => void;
  onSheetUpdated: (rows: SheetTripRecord[]) => void;
  onSavedReturnToRecords?: (recordId: string) => void;
  onOptimisticUpdate?: (
    payload: TripRecordPayload,
    status: 'syncing' | 'synced' | 'failed',
    error?: string
  ) => void;
  onQueueChanged: () => void;
}

/** Deterministic invoice number for a saved record (does not bump collision suffix). */
function computeRecordInvoiceNumber(vehicle: string, dateDisplay: string): string {
  const digits = (vehicle || '').replace(/\D/g, '');
  const last4 = digits.length >= 4 ? digits.slice(-4) : (digits || '0000').padStart(4, '0');
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((dateDisplay || '').trim());
  const dd = m ? m[1] : '01';
  const mm = m ? m[2] : '01';
  const yy = m ? m[3].slice(-2) : '26';
  return `SSRL${last4}${dd}${mm}${yy}`;
}

function formSignature(form: TripFormState): string {
  return JSON.stringify({
    date: form.date.trim(),
    vehicle: form.vehicle.trim(),
    party: form.party.trim(),
    to: form.to.trim(),
    ownerName: form.ownerName.trim(),
    ownerNumber: form.ownerNumber.trim(),
    driverName: form.driverName.trim(),
    driverNumber: form.driverNumber.trim(),
    totalWeightEnabled: form.totalWeightEnabled,
    totalWeight: form.totalWeight.trim(),
    totalWeightPerTon: form.totalWeightPerTon.trim(),
    tripAmount: form.tripAmount.trim(),
    haltingEnabled: form.haltingEnabled,
    haltingDescription: form.haltingDescription.trim(),
    haltingAmount: form.haltingAmount.trim(),
    commission: form.commission.trim(),
    mamulEnabled: form.mamulEnabled,
    mamulNote: form.mamulNote.trim(),
    mamulAmount: form.mamulAmount.trim(),
    advanceEnabled: form.advanceEnabled,
    advanceAmount: form.advanceAmount.trim(),
    totalManuallyEdited: form.totalManuallyEdited,
    totalOverride: form.totalOverride.trim(),
  });
}

function ddmmyyyyToIso(display: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((display || '').trim());
  if (!m || parseDDMMYYYYToMs(display) === null) {
    return new Date().toISOString().slice(0, 10);
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export const RecordInvoiceScreen: React.FC<RecordInvoiceScreenProps> = ({
  record,
  companySettings,
  resolvedTheme,
  pendingCount,
  onOpenTheme,
  onBackToRecords,
  onGoHome,
  onSheetUpdated,
  onSavedReturnToRecords,
  onOptimisticUpdate,
  onQueueChanged,
}) => {
  const [savedBaseline, setSavedBaseline] = useState<{
    vehicle: string;
    date: string;
    invoiceNumber: string;
    sig: string;
  }>(() => {
    const initial = sheetRecordToForm(record);
    return {
      vehicle: initial.vehicle,
      date: initial.date,
      invoiceNumber: computeRecordInvoiceNumber(record.vehicle, record.date),
      sig: formSignature(initial),
    };
  });

  const [form, setForm] = useState<TripFormState>(() => sheetRecordToForm(record));
  const [showErrors, setShowErrors] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [syncMsg, setSyncMsg] = useState('');
  const [syncErr, setSyncErr] = useState('');
  const [lastPayload, setLastPayload] = useState<TripRecordPayload | null>(null);
  const [hasPrintedOrSaved, setHasPrintedOrSaved] = useState(false);
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);

  const errors = useMemo(() => validateTripForm(form), [form]);
  const hasErrors = Object.keys(errors).length > 0;
  const isDirty = useMemo(
    () => formSignature(form) !== savedBaseline.sig,
    [form, savedBaseline.sig]
  );

  const vehicleChanged =
    normalizeVehicleKey(form.vehicle) !== normalizeVehicleKey(savedBaseline.vehicle);

  // Warn on tab close/refresh when unsaved edits exist
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Listen to browser afterprint
  useEffect(() => {
    const onAfterPrint = () => {
      setHasPrintedOrSaved(true);
    };
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  // Build InvoiceDraft for live preview & print output, keeping the saved invoice number until saved
  const invoiceDraft: InvoiceDraft = useMemo(() => {
    const totals = computeTripFormTotals(form);
    const iso = ddmmyyyyToIso(form.date);
    const base = createEmptyDraft('manual');
    const tripAmt = totals.tripAmount;
    const toVal = form.to.trim();
    const particulars = toVal ? `BANGALORE TO ${toVal.toUpperCase()}` : 'TRIP';

    return {
      ...base,
      invoiceNumber: savedBaseline.invoiceNumber,
      invoiceDate: iso,
      toLocation: toVal.toUpperCase(),
      customerName: form.party.trim().toUpperCase(),
      ownerName: form.ownerName.trim().toUpperCase(),
      ownerNumber: form.ownerNumber.trim(),
      driverName: form.driverName.trim().toUpperCase(),
      driverNumber: form.driverNumber.trim(),
      totalWeightEnabled: form.totalWeightEnabled,
      totalWeight: form.totalWeight.trim().toUpperCase(),
      weightPerTon: form.totalWeightPerTon.trim().toUpperCase(),
      totalHireInput: form.tripAmount,
      totalHire: tripAmt,
      advanceEnabled: form.advanceEnabled,
      advanceInput: form.advanceAmount,
      advance: totals.advance,
      haltingEnabled: form.haltingEnabled,
      haltingDescription: form.haltingDescription.trim().toUpperCase(),
      haltingAmountInput: form.haltingAmount,
      haltingAmount: totals.halting,
      balance: totals.balance,
      commissionInput: form.commission,
      commission: totals.commission,
      mamulEnabled: form.mamulEnabled,
      mamulNote: form.mamulNote.trim().toUpperCase(),
      mamulAmountInput: form.mamulAmount,
      mamulAmount: totals.mamul,
      totalManuallyEdited: form.totalManuallyEdited,
      totalOverrideInput: form.totalOverride,
      totalTrips: 1,
      subtotal: tripAmt,
      total: totals.effectiveTotal,
      vehicles: [
        {
          id: 'rec-veh',
          vehicleNumber: form.vehicle.trim().toUpperCase(),
          rows: [
            {
              id: 'rec-row',
              date: iso,
              dateDisplay: form.date,
              dateConfirmed: true,
              particulars,
              trips: 1,
              tripsInput: '1',
              rate: tripAmt,
              rateInput: String(tripAmt),
              amount: tripAmt,
            },
          ],
        },
      ],
    };
  }, [form, savedBaseline.invoiceNumber]);

  const submitCorrection = async (payload: TripRecordPayload) => {
    setLastPayload(payload);
    setSyncState('sending');
    setSyncMsg('Saving correction row...');
    setSyncErr('');
    onOptimisticUpdate?.(payload, 'syncing');

    const res = await submitAndVerifyTripRecord(payload, (msg) => setSyncMsg(msg));
    onQueueChanged();

    if (res.status === 'synced') {
      if (res.rows) onSheetUpdated(res.rows);
      onOptimisticUpdate?.(payload, 'synced');
      const nextInvNo = computeRecordInvoiceNumber(payload.vehicle, payload.date);
      setSavedBaseline({
        vehicle: payload.vehicle,
        date: payload.date,
        invoiceNumber: nextInvNo,
        sig: formSignature(form),
      });
      setSyncState('synced');
      setSyncMsg(`${ACTION.CORRECTION} saved (${payload.recordId})`);
      setHasPrintedOrSaved(true);
      onSavedReturnToRecords?.(payload.recordId);
    } else {
      const reason = res.reason || `${ACTION.CORRECTION} row not confirmed in ${SHEET.TAB_NAME}.`;
      onOptimisticUpdate?.(payload, 'failed', reason);
      setSyncState('failed');
      setSyncErr(reason);
    }
  };

  const handleSaveChanges = async () => {
    if (syncState === 'sending') return;
    if (hasErrors) {
      setShowErrors(true);
      return;
    }
    const payload = formToTripPayload(form, record.recordId, ACTION.CORRECTION);
    await submitCorrection(payload);
  };

  const handlePrintWithoutSaving = () => {
    setHasPrintedOrSaved(true);
    window.print();
  };

  const handleBackClick = () => {
    if (isDirty) {
      setShowLeaveWarning(true);
    } else {
      onBackToRecords();
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeStep={0}
        resolvedTheme={resolvedTheme}
        onBack={handleBackClick}
        backLabel="Back to Records"
        onOpenTheme={onOpenTheme}
        pendingCount={pendingCount}
        onOpenRecords={handleBackClick}
        maxWidthClass="md:max-w-5xl lg:max-w-7xl"
      />

      <main className="flex-1 w-full md:max-w-5xl lg:max-w-7xl print:max-w-none mx-auto px-page-margin md:px-gutter-xl print:px-0 py-gutter-lg md:py-gutter-xl print:py-0 flex flex-col gap-gutter-lg">
        {/* Top bar (hidden on print) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md flex-wrap print:hidden">
          <div>
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background">
              Record invoice
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {SHEET.RECORD_ID_HEADER}: <span className="font-mono">{record.recordId}</span> · Invoice No:{' '}
              <span className="font-mono font-semibold">{savedBaseline.invoiceNumber}</span>
              {isDirty ? ' · Unsaved edits' : ''}
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <button
              type="button"
              onClick={handleBackClick}
              className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs transition-all duration-150 active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span>Back to Records</span>
            </button>
            <button
              type="button"
              onClick={handlePrintWithoutSaving}
              className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs transition-all duration-150 active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              <span>Print without saving</span>
            </button>
            <button
              type="button"
              disabled={syncState === 'sending'}
              onClick={handleSaveChanges}
              className="min-h-[44px] px-gutter-lg rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-lg inline-flex items-center gap-gutter-xs transition-all duration-150 active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]">
                {syncState === 'sending' ? 'sync' : 'save'}
              </span>
              <span>{syncState === 'sending' ? 'Saving...' : 'Save changes'}</span>
            </button>
          </div>
        </div>

        {/* Vehicle changed invoice number notice */}
        {vehicleChanged && (
          <div
            role="status"
            className="print:hidden rounded-md border border-warning bg-light-warning-container dark:bg-dark-warning-container px-gutter-md py-gutter-sm flex items-center gap-gutter-sm text-light-on-warning-container dark:text-dark-on-warning-container"
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              info
            </span>
            <span className="font-body text-body-sm font-medium">
              The invoice number will change on save (currently showing {savedBaseline.invoiceNumber}).
            </span>
          </div>
        )}

        {/* Sync Feedback */}
        {syncState !== 'idle' && (
          <div className="print:hidden">
            <SyncFeedback
              state={syncState}
              statusMessage={syncMsg}
              errorReason={syncErr}
              onRetry={lastPayload ? () => submitCorrection(lastPayload) : undefined}
            />
          </div>
        )}

        {/* Back to Home banner after printing or saving */}
        {hasPrintedOrSaved && (
          <div className="print:hidden ssrl-sheet-enter rounded-lg border border-success bg-light-success-container dark:bg-dark-success-container p-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm text-light-on-success-container dark:text-dark-on-success-container">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[20px] shrink-0">check_circle</span>
              <span className="font-body text-body-sm">
                {syncState === 'synced'
                  ? 'Changes saved as a Correction row.'
                  : 'Print view opened.'}{' '}
                You can return home or continue editing.
              </span>
            </div>
            <button
              type="button"
              onClick={onGoHome}
              className="min-h-[44px] px-gutter-lg rounded bg-light-surface dark:bg-dark-surface border border-success text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs shrink-0 transition-transform duration-150 active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]">home</span>
              <span>Back to Home</span>
            </button>
          </div>
        )}

        {/* Editor left, live printable invoice right on desktop; stacked on mobile/tablet */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start print:block">
          <div className="lg:col-span-6 print:hidden flex flex-col gap-gutter-md">
            <TripRecordFormCards
              form={form}
              errors={errors}
              showErrors={showErrors}
              onChange={setForm}
            />
            {showErrors && hasErrors && (
              <p
                role="alert"
                className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                Fix the highlighted fields before saving changes.
              </p>
            )}
          </div>

          <div className="lg:col-span-6 lg:sticky lg:top-20 print:static print:w-full">
            <span className="print:hidden block font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-gutter-xs">
              Live invoice preview
            </span>
            <InvoiceSheet
              id="printable-record-invoice"
              draft={invoiceDraft}
              companySettings={companySettings}
            />
          </div>
        </div>
      </main>

      {/* Unsaved-changes confirmation dialog */}
      {showLeaveWarning && (
        <div
          className="ssrl-fade-enter fixed inset-0 z-50 bg-light-on-background/45 dark:bg-dark-background/75 flex items-center justify-center p-page-margin print:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLeaveWarning(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unsaved-title"
            className="ssrl-sheet-enter w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
          >
            <h2
              id="unsaved-title"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Unsaved changes
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              You have unsaved edits on this invoice. Leave without saving?
            </p>
            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setShowLeaveWarning(false)}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveWarning(false);
                  onBackToRecords();
                }}
                className="min-h-[44px] px-gutter-md rounded bg-error text-on-error font-label text-label-md"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
