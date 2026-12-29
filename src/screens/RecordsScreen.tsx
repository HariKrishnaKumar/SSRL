import React, { useEffect, useMemo, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { DateInputField } from '../components/DateInputField';
import { TripRecordFormCards } from '../components/TripRecordFormCards';
import { SyncFeedback } from '../components/SyncFeedback';
import { DeleteDiagnosticsPanel } from '../components/DeleteDiagnosticsPanel';
import { SkeletonCardList, SkeletonTableRows } from '../components/Skeleton';
import {
  PendingQueueItem,
  SheetTripRecord,
  SyncState,
  TripFormState,
  TripRecordPayload,
  formToTripPayload,
  normalizeSearchKey,
  normalizeVehicleKey,
  parseDDMMYYYYToMs,
  sheetRecordToForm,
  toUpperKeepNil,
  validateTripForm,
} from '../types/tripRecord';
import { FIXED_FROM_LOCATION } from '../types/invoice';
import { ACTION, SHEET } from '../config/keys';
import { normalizeId } from '../utils/normalize';
import { formatINR } from '../utils/format';
import { deleteRecordFromSheet } from '../utils/deleteRecord';
import { submitAndVerifyTripRecord } from '../utils/sheets';

interface RecordsScreenProps {
  resolvedTheme: 'light' | 'dark';
  latestRecords: SheetTripRecord[];
  sheetLoading: boolean;
  sheetError: string;
  lastUpdated: string | null;
  pendingQueue: PendingQueueItem[];
  onRefreshSheet: () => void;
  onSheetUpdated: (rows: SheetTripRecord[]) => void;
  onOptimisticUpdate?: (
    payload: TripRecordPayload,
    status: 'syncing' | 'synced' | 'failed',
    error?: string
  ) => void;
  onRetryOptimistic?: (rec: SheetTripRecord) => void;
  onDeleteRecord?: (rec: SheetTripRecord) => void;
  onDeleteStart?: (rec: SheetTripRecord) => void;
  onDeleteSuccess?: (rec: SheetTripRecord, removed: number) => void;
  onDeleteFail?: (rec: SheetTripRecord, reason: string) => void;
  deleteFeedback?: {
    state: 'idle' | 'sending' | 'synced' | 'failed';
    title?: string;
    message?: string;
    error?: string;
    record?: SheetTripRecord;
  };
  onDismissDeleteFeedback?: () => void;
  onRetryPending: () => void;
  onQueueChanged: () => void;
  onOpenTheme: () => void;
  onBack: () => void;
  onOpenCommission: () => void;
  onPrintRecord?: (rec: SheetTripRecord) => void;
  onLoadIntoInvoice?: (rec: SheetTripRecord) => void;
}

type SortField = 'date' | 'vehicle' | 'party' | 'total';
type SortDir = 'asc' | 'desc';

function formatDateLocal(dt: Date): string {
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function computeRecordInvoiceNo(vehicle: string, dateDisplay: string): string {
  const digits = (vehicle || '').replace(/\D/g, '');
  const last4 = digits.length >= 4 ? digits.slice(-4) : (digits || '0000').padStart(4, '0');
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((dateDisplay || '').trim());
  const dd = m ? m[1] : '01';
  const mm = m ? m[2] : '01';
  const yy = m ? m[3].slice(-2) : '26';
  return `SSRL${last4}${dd}${mm}${yy}`;
}

function tripFormSignature(f: TripFormState): string {
  return JSON.stringify({
    date: f.date.trim(),
    vehicle: f.vehicle.trim(),
    party: f.party.trim(),
    to: f.to.trim(),
    ownerName: f.ownerName.trim(),
    ownerNumber: f.ownerNumber.trim(),
    driverName: f.driverName.trim(),
    driverNumber: f.driverNumber.trim(),
    totalWeightEnabled: f.totalWeightEnabled,
    totalWeight: f.totalWeight.trim(),
    totalWeightPerTon: f.totalWeightPerTon.trim(),
    tripAmount: f.tripAmount.trim(),
    haltingEnabled: f.haltingEnabled,
    haltingDescription: f.haltingDescription.trim(),
    haltingAmount: f.haltingAmount.trim(),
    commission: f.commission.trim(),
    mamulEnabled: f.mamulEnabled,
    mamulNote: f.mamulNote.trim(),
    mamulAmount: f.mamulAmount.trim(),
    advanceEnabled: f.advanceEnabled,
    advanceAmount: f.advanceAmount.trim(),
    totalManuallyEdited: f.totalManuallyEdited,
    totalOverride: f.totalOverride.trim(),
  });
}

export const RecordsScreen: React.FC<RecordsScreenProps> = ({
  resolvedTheme,
  latestRecords,
  sheetLoading,
  sheetError,
  lastUpdated,
  pendingQueue,
  onRefreshSheet,
  onSheetUpdated,
  onOptimisticUpdate,
  onRetryOptimistic,
  onDeleteRecord,
  onDeleteStart,
  onDeleteSuccess,
  onDeleteFail,
  deleteFeedback,
  onDismissDeleteFeedback,
  onRetryPending,
  onQueueChanged,
  onOpenTheme,
  onBack,
  onOpenCommission,
  onPrintRecord,
  onLoadIntoInvoice,
}) => {
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [minTotal, setMinTotal] = useState('');
  const [maxTotal, setMaxTotal] = useState('');
  const [lastNDays, setLastNDays] = useState('30');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const fromMs = parseDDMMYYYYToMs(customFrom);
  const toMsRaw = parseDDMMYYYYToMs(customTo);
  const dateRangeInvalid = fromMs !== null && toMsRaw !== null && fromMs > toMsRaw;

  const applyLastNDays = () => {
    const n = Math.max(1, Number(lastNDays) || 30);
    const today = new Date();
    const start = new Date();
    start.setDate(today.getDate() - n);
    setCustomFrom(formatDateLocal(start));
    setCustomTo(formatDateLocal(today));
  };

  // Edit / Correction modal state
  const [editingRecord, setEditingRecord] = useState<SheetTripRecord | null>(null);
  const [editForm, setEditForm] = useState<TripFormState | null>(null);
  const [editBaseline, setEditBaseline] = useState<{
    vehicle: string;
    date: string;
    invoiceNumber: string;
    sig: string;
  } | null>(null);
  const [editShowErrors, setEditShowErrors] = useState(false);
  const [editSyncState, setEditSyncState] = useState<SyncState>('idle');
  const [editSyncMsg, setEditSyncMsg] = useState('');
  const [editSyncErr, setEditSyncErr] = useState('');
  const [editLastPayload, setEditLastPayload] = useState<TripRecordPayload | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Delete confirmation dialog state
  const [deletingRecord, setDeletingRecord] = useState<SheetTripRecord | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [editSuccessMsg, setEditSuccessMsg] = useState('');

  useEffect(() => {
    if (!editSuccessMsg) return;
    const t = window.setTimeout(() => setEditSuccessMsg(''), 6000);
    return () => window.clearTimeout(t);
  }, [editSuccessMsg]);

  const openDelete = (rec: SheetTripRecord) => {
    setDeletingRecord(rec);
    setDeleteConfirmText('');
  };

  const closeDelete = () => {
    setDeletingRecord(null);
    setDeleteConfirmText('');
  };

  async function handleDelete(recordId: string, rec?: SheetTripRecord) {
    const normalized = normalizeId(recordId);
    const target = rec ?? latestRecords.find((r) => normalizeId(r.recordId) === normalized);
    if (target?.isPendingOnly) {
      onDeleteRecord?.(target);
      return;
    }
    setDeleteError('');
    if (target) onDeleteStart?.(target);
    try {
      const removed = await deleteRecordFromSheet(
        target?.recordId ?? recordId,
        target?.isPendingOnly ? 'local pending queue' : 'sheet row'
      );
      if (target) onDeleteSuccess?.(target, removed);
      onRefreshSheet();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed.';
      setDeleteError(msg);
      if (target) onDeleteFail?.(target, msg);
    }
  }

  const confirmDelete = () => {
    if (!deletingRecord || deleteConfirmText !== 'DELETE') return;
    const rec = deletingRecord;
    closeDelete();
    void handleDelete(rec.recordId, rec);
  };

  const isEditDirty = useMemo(
    () => Boolean(editForm && editBaseline && tripFormSignature(editForm) !== editBaseline.sig),
    [editForm, editBaseline]
  );

  const editVehicleOrDateChanged = useMemo(() => {
    if (!editForm || !editBaseline) return false;
    return (
      normalizeVehicleKey(editForm.vehicle) !== normalizeVehicleKey(editBaseline.vehicle) ||
      editForm.date.trim() !== editBaseline.date.trim()
    );
  }, [editForm, editBaseline]);

  // Refresh every 60 seconds while Records screen is open
  useEffect(() => {
    onRefreshSheet();
    const id = window.setInterval(() => {
      onRefreshSheet();
    }, 60000);
    return () => window.clearInterval(id);
  }, [onRefreshSheet]);

  const uniqueVehicles = useMemo(() => {
    const map = new Map<string, string>();
    latestRecords.forEach((r) => {
      const k = normalizeVehicleKey(r.vehicle);
      if (k && !map.has(k)) map.set(k, r.vehicle.toUpperCase());
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [latestRecords]);

  const filtered = useMemo(() => {
    if (dateRangeInvalid) return [];
    const qKey = normalizeSearchKey(search);
    const vehKey = normalizeVehicleKey(vehicleFilter);
    const minN = minTotal.trim() !== '' ? Number(minTotal) : null;
    const maxN = maxTotal.trim() !== '' ? Number(maxTotal) : null;
    const toMs = toMsRaw !== null ? toMsRaw + 86399999 : null;

    const list = latestRecords.filter((r) => {
      // Single search box matches Vehicle Number OR Party Name (partial, ignoring case & spaces)
      if (qKey) {
        const vMatch = normalizeSearchKey(r.vehicle).includes(qKey);
        const pMatch = normalizeSearchKey(r.party).includes(qKey);
        if (!vMatch && !pMatch) return false;
      }

      if (vehKey && !normalizeVehicleKey(r.vehicle).includes(vehKey)) return false;
      if (minN !== null && Number.isFinite(minN) && r.totalNum < minN) return false;
      if (maxN !== null && Number.isFinite(maxN) && r.totalNum > maxN) return false;

      if (fromMs !== null || toMs !== null) {
        const recMs = parseDDMMYYYYToMs(r.date) ?? r.timestampMs;
        if (fromMs !== null && recMs < fromMs) return false;
        if (toMs !== null && recMs > toMs) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        const am = parseDDMMYYYYToMs(a.date) ?? a.timestampMs;
        const bm = parseDDMMYYYYToMs(b.date) ?? b.timestampMs;
        cmp = am - bm || a.rowIndex - b.rowIndex;
      } else if (sortField === 'vehicle') {
        cmp = a.vehicle.localeCompare(b.vehicle);
      } else if (sortField === 'party') {
        cmp = a.party.localeCompare(b.party);
      } else {
        cmp = a.totalNum - b.totalNum;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [latestRecords, search, vehicleFilter, minTotal, maxTotal, fromMs, toMsRaw, dateRangeInvalid, sortField, sortDir]);

  const totalSum = useMemo(
    () => Math.round(filtered.reduce((acc, r) => acc + r.totalNum, 0) * 100) / 100,
    [filtered]
  );

  const openEdit = (rec: SheetTripRecord) => {
    const initial = sheetRecordToForm(rec);
    setEditingRecord(rec);
    setEditForm(initial);
    setEditBaseline({
      vehicle: initial.vehicle,
      date: initial.date,
      invoiceNumber: computeRecordInvoiceNo(rec.vehicle, rec.date),
      sig: tripFormSignature(initial),
    });
    setEditShowErrors(false);
    setEditSyncState('idle');
    setEditSyncMsg('');
    setEditSyncErr('');
    setEditLastPayload(null);
    setShowDiscardConfirm(false);
  };

  const forceCloseEdit = () => {
    setEditingRecord(null);
    setEditForm(null);
    setEditBaseline(null);
    setEditSyncState('idle');
    setShowDiscardConfirm(false);
  };

  const requestCloseEdit = () => {
    if (isEditDirty) {
      setShowDiscardConfirm(true);
    } else {
      forceCloseEdit();
    }
  };

  // Close Delete dialog on Escape
  useEffect(() => {
    if (!deletingRecord) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDelete();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deletingRecord]);

  // Close on Escape (shows discard prompt if dirty)
  useEffect(() => {
    if (!editingRecord) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else if (isEditDirty) {
          setShowDiscardConfirm(true);
        } else {
          forceCloseEdit();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingRecord, isEditDirty, showDiscardConfirm]);

  const submitCorrection = async (payload: TripRecordPayload) => {
    setEditLastPayload(payload);
    setEditSyncState('sending');
    setEditSyncMsg('Submitting correction row...');
    setEditSyncErr('');
    onOptimisticUpdate?.(payload, 'syncing');
    const res = await submitAndVerifyTripRecord(payload, (msg) => setEditSyncMsg(msg));
    onQueueChanged();
    if (res.status === 'synced') {
      if (res.rows) onSheetUpdated(res.rows);
      onRefreshSheet();
      onOptimisticUpdate?.(payload, 'synced');
      forceCloseEdit();
      setEditSuccessMsg(`${ACTION.CORRECTION} saved for ${normalizeId(payload.recordId)}`);
      window.history.replaceState(null, '', '#12_records');
    } else {
      const reason = res.reason || `${ACTION.CORRECTION} row not confirmed in sheet.`;
      onOptimisticUpdate?.(payload, 'failed', reason);
      setEditSyncState('failed');
      setEditSyncErr(reason);
    }
  };

  const handleSaveCorrection = async () => {
    if (!editingRecord || !editForm || editSyncState === 'sending') return;
    const errs = validateTripForm(editForm);
    if (Object.keys(errs).length > 0) {
      setEditShowErrors(true);
      return;
    }
    const payload = formToTripPayload(editForm, editingRecord.recordId, ACTION.CORRECTION);
    await submitCorrection(payload);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const inputBase =
    'min-h-[40px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary';

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeStep={0}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back to home"
        onOpenTheme={onOpenTheme}
        pendingCount={pendingQueue.length}
        onOpenRecords={() => {}}
        onOpenCommission={onOpenCommission}
        maxWidthClass="md:max-w-5xl lg:max-w-7xl"
      />

      <main className="flex-1 w-full md:max-w-5xl lg:max-w-7xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl flex flex-col gap-gutter-lg">
        {/* Heading + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md flex-wrap">
          <div>
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background">
              Trip records
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Latest version of each record. Auto-refreshes every 60s.
              {lastUpdated ? ` · Last updated ${new Date(lastUpdated).toLocaleTimeString('en-IN')}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm flex-wrap">
            {pendingQueue.length > 0 && (
              <button
                type="button"
                onClick={onRetryPending}
                className="min-h-[40px] px-gutter-md rounded bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-md inline-flex items-center gap-gutter-xs"
              >
                <span className="material-symbols-outlined text-[18px]">cloud_upload</span>
                <span>Sync pending ({pendingQueue.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefreshSheet}
              disabled={sheetLoading}
              className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[18px] ${
                  sheetLoading ? 'ssrl-spinner' : ''
                }`}
              >
                refresh
              </span>
              <span>{sheetLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {sheetError && (
          <div
            role="alert"
            className="rounded-md border border-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
          >
            {sheetError}
          </div>
        )}

        {editSuccessMsg && (
          <SyncFeedback
            state="synced"
            title="Saved"
            statusMessage={editSuccessMsg}
            onDismiss={() => setEditSuccessMsg('')}
          />
        )}

        {deleteError && (!deleteFeedback || deleteFeedback.state === 'idle') && (
          <div
            role="alert"
            className="rounded-md border border-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
          >
            {deleteError}
          </div>
        )}

        {deleteFeedback && deleteFeedback.state !== 'idle' && (
          <SyncFeedback
            state={deleteFeedback.state}
            title={deleteFeedback.title}
            statusMessage={deleteFeedback.message}
            errorReason={deleteFeedback.error}
            onRetry={
              deleteFeedback.state === 'failed' && deleteFeedback.record
                ? () => void handleDelete(deleteFeedback.record!.recordId, deleteFeedback.record!)
                : undefined
            }
            onDismiss={
              deleteFeedback.state !== 'sending'
                ? () => {
                    setDeleteError('');
                    onDismissDeleteFeedback?.();
                  }
                : undefined
            }
          />
        )}

        {/* Filters Card */}
        <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md md:p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
            <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Search Vehicle or Party
              </span>
              <input
                type="search"
                value={search}
                placeholder="Vehicle number or party name..."
                onChange={(e) => setSearch(e.target.value)}
                className={inputBase}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Vehicle
              </span>
              <input
                type="text"
                list="records-vehicle-list"
                value={vehicleFilter}
                placeholder="All vehicles"
                onChange={(e) => setVehicleFilter(e.target.value)}
                className={inputBase}
              />
              <datalist id="records-vehicle-list">
                {uniqueVehicles.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Min Total ₹
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={minTotal}
                placeholder="Any"
                onChange={(e) => setMinTotal(e.target.value)}
                className={`${inputBase} tabular-nums`}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Max Total ₹
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={maxTotal}
                placeholder="Any"
                onChange={(e) => setMaxTotal(e.target.value)}
                className={`${inputBase} tabular-nums`}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm items-end">
            <DateInputField
              label="From date (DD/MM/YYYY)"
              value={customFrom}
              onChange={setCustomFrom}
              invalid={dateRangeInvalid}
            />
            <DateInputField
              label="To date (DD/MM/YYYY)"
              value={customTo}
              onChange={setCustomTo}
              invalid={dateRangeInvalid}
            />

            <div className="flex items-end gap-1.5">
              <label className="flex flex-col gap-1 w-20 shrink-0">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Last N days
                </span>
                <input
                  type="number"
                  min={1}
                  value={lastNDays}
                  onChange={(e) => setLastNDays(e.target.value)}
                  className={`${inputBase} tabular-nums`}
                />
              </label>
              <button
                type="button"
                onClick={applyLastNDays}
                className="min-h-[40px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:border-primary shrink-0"
              >
                Apply
              </button>
              {(customFrom || customTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomFrom('');
                    setCustomTo('');
                  }}
                  className="min-h-[40px] px-gutter-sm rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline font-label text-label-sm shrink-0"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-center gap-gutter-sm">
              <label className="flex flex-col gap-1 flex-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sort by
                </span>
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className={inputBase}
                >
                  <option value="date">Date</option>
                  <option value="vehicle">Vehicle</option>
                  <option value="party">Party</option>
                  <option value="total">Total</option>
                </select>
              </label>
              <button
                type="button"
                aria-label={`Sort direction ${sortDir}`}
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="mt-5 min-h-[40px] min-w-[40px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}
                </span>
              </button>
            </div>
          </div>

          {dateRangeInvalid && (
            <p
              role="alert"
              className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
            >
              From date cannot be after To date.
            </p>
          )}
        </section>

        {/* Summary bar (reserved height to stop layout shift) */}
        <div className="min-h-[56px] flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Matching records:
            </span>
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {filtered.length}
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sum of Total:
            </span>
            <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {formatINR(totalSum)}
            </span>
          </div>
        </div>

        {/* Loading skeleton / Empty state */}
        {sheetLoading && latestRecords.length === 0 ? (
          <>
            <div className="md:hidden">
              <SkeletonCardList count={4} />
            </div>
            <div className="hidden md:block">
              <SkeletonTableRows count={5} cols={7} />
            </div>
          </>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-section flex flex-col items-center gap-gutter-sm text-center">
            <span
              className="material-symbols-outlined text-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              aria-hidden="true"
            >
              {search || vehicleFilter || customFrom || customTo || minTotal || maxTotal
                ? 'search_off'
                : 'inbox'}
            </span>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {search || vehicleFilter || customFrom || customTo || minTotal || maxTotal
                ? 'No trip records match the current filters.'
                : 'No trip records found in Google Sheet yet.'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (search || vehicleFilter || customFrom || customTo || minTotal || maxTotal) {
                  setSearch('');
                  setVehicleFilter('');
                  setCustomFrom('');
                  setCustomTo('');
                  setMinTotal('');
                  setMaxTotal('');
                } else {
                  onRefreshSheet();
                }
              }}
              className="mt-1 min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-all duration-150 active:scale-[0.98]"
            >
              {search || vehicleFilter || customFrom || customTo || minTotal || maxTotal
                ? 'Clear filters'
                : 'Refresh records'}
            </button>
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden flex flex-col gap-gutter-sm">
              {filtered.map((rec) => {
                const opt = rec.optimisticStatus;
                return (
                  <div
                    key={rec.recordId}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEdit(rec)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEdit(rec);
                      }
                    }}
                    className={`text-left rounded-lg border bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm flex flex-col gap-gutter-xs hover:border-primary cursor-pointer ${
                      opt === 'failed'
                        ? 'border-error'
                        : opt === 'synced'
                        ? 'border-success'
                        : opt === 'syncing'
                        ? 'border-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface uppercase">
                        {rec.vehicle ? rec.vehicle.toUpperCase() : '-'}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {rec.date}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate uppercase">
                        {rec.party ? rec.party.toUpperCase() : '-'} · {FIXED_FROM_LOCATION} → {toUpperKeepNil(rec.to)}
                      </span>
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
                        {formatINR(rec.totalNum)}
                      </span>
                    </div>
                    {opt === 'failed' && rec.optimisticError && (
                      <p className="font-body text-[12px] text-light-on-error-container dark:text-dark-on-error-container break-words">
                        {rec.optimisticError}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant flex-wrap">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-mono truncate">{rec.recordId}</span>
                        {opt === 'syncing' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label inline-flex items-center gap-1 shrink-0">
                            <span className="material-symbols-outlined text-[13px] ssrl-spinner" aria-hidden="true">
                              progress_activity
                            </span>
                            Syncing
                          </span>
                        ) : opt === 'synced' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label inline-flex items-center gap-1 shrink-0">
                            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                              check_circle
                            </span>
                            Synced
                          </span>
                        ) : opt === 'failed' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label inline-flex items-center gap-1 shrink-0">
                            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                              cancel
                            </span>
                            Failed
                          </span>
                        ) : rec.action === ACTION.CORRECTION ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label shrink-0">
                            Corrected
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0 flex-wrap justify-end">
                        {opt === 'failed' && onRetryOptimistic && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRetryOptimistic(rec);
                            }}
                            className="min-h-[36px] px-gutter-sm rounded bg-error text-on-error font-label text-label-sm inline-flex items-center gap-1 shrink-0"
                          >
                            <span className="material-symbols-outlined text-[16px]">refresh</span>
                            <span>Retry</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(rec);
                          }}
                          className="min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm inline-flex items-center gap-1 shrink-0 hover:border-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                          <span>Edit</span>
                        </button>
                        {onDeleteRecord && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDelete(rec);
                            }}
                            className="min-h-[36px] px-gutter-sm rounded border border-error bg-light-surface dark:bg-dark-surface text-error font-label text-label-sm inline-flex items-center gap-1 shrink-0 hover:bg-light-error-container dark:hover:bg-dark-error-container"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                            <span>Delete</span>
                          </button>
                        )}
                        {onPrintRecord && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPrintRecord(rec);
                            }}
                            className="min-h-[36px] px-gutter-sm rounded border border-primary bg-light-primary-container/60 dark:bg-dark-primary-container/60 text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm inline-flex items-center gap-1 shrink-0"
                          >
                            <span className="material-symbols-outlined text-[16px]">print</span>
                            <span>Print invoice</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop / Tablet table */}
            <div className="hidden md:block rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-sm overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                  <tr>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <button type="button" onClick={() => toggleSort('date')} className="hover:underline">
                        Date {sortField === 'date' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <button type="button" onClick={() => toggleSort('vehicle')} className="hover:underline">
                        Vehicle {sortField === 'vehicle' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <button type="button" onClick={() => toggleSort('party')} className="hover:underline">
                        Party {sortField === 'party' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Route
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Owner / Driver
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                      <button type="button" onClick={() => toggleSort('total')} className="hover:underline">
                        Total {sortField === 'total' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Status
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {filtered.map((rec) => (
                    <tr
                      key={rec.recordId}
                      onClick={() => openEdit(rec)}
                      className="cursor-pointer hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                    >
                      <td className="py-gutter-sm px-gutter-md font-body text-body-sm tabular-nums whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-body text-body-sm font-medium whitespace-nowrap uppercase">
                        {rec.vehicle ? rec.vehicle.toUpperCase() : '-'}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-body text-body-sm uppercase">
                        {rec.party ? rec.party.toUpperCase() : '-'}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                        {FIXED_FROM_LOCATION} → {toUpperKeepNil(rec.to)}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {toUpperKeepNil(rec.ownerName)} / {toUpperKeepNil(rec.driverName)}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-body text-body-sm font-semibold tabular-nums text-right whitespace-nowrap">
                        {formatINR(rec.totalNum)}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-label text-label-sm whitespace-nowrap">
                        {rec.optimisticStatus === 'syncing' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px] ssrl-spinner" aria-hidden="true">
                              progress_activity
                            </span>
                            Syncing
                          </span>
                        ) : rec.optimisticStatus === 'synced' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              check_circle
                            </span>
                            Synced
                          </span>
                        ) : rec.optimisticStatus === 'failed' ? (
                          <span
                            title={rec.optimisticError || 'Sync failed'}
                            className="px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container inline-flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              cancel
                            </span>
                            Failed
                          </span>
                        ) : rec.action === ACTION.CORRECTION ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                            {ACTION.CORRECTION}
                          </span>
                        ) : (
                          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {ACTION.NEW}
                          </span>
                        )}
                      </td>
                      <td className="py-gutter-sm px-gutter-md text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-gutter-xs">
                          {rec.optimisticStatus === 'failed' && onRetryOptimistic && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRetryOptimistic(rec);
                              }}
                              className="min-h-[36px] px-gutter-sm rounded bg-error text-on-error font-label text-label-sm inline-flex items-center gap-1 transition-all duration-150 active:scale-[0.98]"
                            >
                              <span className="material-symbols-outlined text-[16px]">refresh</span>
                              <span>Retry</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(rec);
                            }}
                            className="min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm inline-flex items-center gap-1 hover:border-primary transition-all duration-150 active:scale-[0.98]"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                            <span>Edit</span>
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDelete(rec);
                              }}
                              className="min-h-[36px] px-gutter-sm rounded border border-error bg-light-surface dark:bg-dark-surface text-error font-label text-label-sm inline-flex items-center gap-1 hover:bg-light-error-container dark:hover:bg-dark-error-container transition-all duration-150 active:scale-[0.98]"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                              <span>Delete</span>
                            </button>
                          )}
                          {onPrintRecord && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPrintRecord(rec);
                              }}
                              className="min-h-[36px] px-gutter-sm rounded border border-primary bg-light-primary-container/60 dark:bg-dark-primary-container/60 text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm inline-flex items-center gap-1 hover:bg-light-primary-container dark:hover:bg-dark-primary-container transition-all duration-150 active:scale-[0.98]"
                            >
                              <span className="material-symbols-outlined text-[16px]">print</span>
                              <span>Print invoice</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <DeleteDiagnosticsPanel />
      </main>

      {/* Edit / Correction Modal */}
      {editingRecord && editForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit trip record"
          onClick={(e) => {
            if (e.target === e.currentTarget) requestCloseEdit();
          }}
          className="ssrl-fade-enter fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto p-page-margin md:p-gutter-xl"
        >
          <div className="ssrl-sheet-enter w-full max-w-4xl rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background shadow-lg p-gutter-lg flex flex-col gap-gutter-lg my-auto">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-background dark:text-dark-on-background">
                  Edit trip record
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {SHEET.RECORD_ID_HEADER}: <span className="font-mono">{editingRecord.recordId}</span>
                  {editBaseline ? (
                    <>
                      {' '}· Invoice No: <span className="font-mono font-semibold">{editBaseline.invoiceNumber}</span>
                    </>
                  ) : null}{' '}
                  · Saves a new Correction row without modifying the original.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit dialog"
                onClick={requestCloseEdit}
                className="min-h-[40px] min-w-[40px] rounded inline-flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

            {editVehicleOrDateChanged && (
              <div
                role="status"
                className="rounded-md border border-warning bg-light-warning-container dark:bg-dark-warning-container px-gutter-md py-gutter-sm flex items-center gap-gutter-sm text-light-on-warning-container dark:text-dark-on-warning-container"
              >
                <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                  info
                </span>
                <span className="font-body text-body-sm font-medium">
                  The invoice number stays the same after an edit
                  {editBaseline ? ` (${editBaseline.invoiceNumber}).` : '.'}
                </span>
              </div>
            )}

            <TripRecordFormCards
              form={editForm}
              errors={validateTripForm(editForm)}
              showErrors={editShowErrors}
              onChange={(updater) =>
                setEditForm((prev) => (prev ? updater(prev) : prev))
              }
            />

            {editSyncState !== 'idle' && (
              <SyncFeedback
                state={editSyncState}
                statusMessage={editSyncMsg}
                errorReason={editSyncErr}
                onRetry={editLastPayload ? () => submitCorrection(editLastPayload) : undefined}
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm flex-wrap">
                {onLoadIntoInvoice && (
                  <button
                    type="button"
                    onClick={() => {
                      onLoadIntoInvoice(editingRecord);
                      forceCloseEdit();
                    }}
                    className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs"
                  >
                    <span className="material-symbols-outlined text-[18px]">description</span>
                    <span>Open in Trip Invoice</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={requestCloseEdit}
                  className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={editSyncState === 'sending'}
                  onClick={handleSaveCorrection}
                  className="min-h-[44px] px-gutter-xl rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-lg inline-flex items-center gap-gutter-xs"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {editSyncState === 'sending' ? 'sync' : 'save'}
                  </span>
                  <span>
                    {editSyncState === 'sending' ? 'Saving...' : 'Save changes'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Discard unsaved changes confirmation */}
      {showDiscardConfirm && (
        <div
          className="ssrl-fade-enter fixed inset-0 z-[60] bg-light-on-background/50 dark:bg-dark-background/80 flex items-center justify-center p-page-margin"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDiscardConfirm(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-edit-title"
            className="ssrl-sheet-enter w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
          >
            <h2
              id="discard-edit-title"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Discard your changes?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your unsaved edits will be lost.
            </p>
            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={forceCloseEdit}
                className="min-h-[44px] px-gutter-md rounded bg-error text-on-error font-label text-label-md"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delete confirmation dialog */}
      {deletingRecord && (
        <div
          className="ssrl-fade-enter fixed inset-0 z-[60] bg-light-on-background/50 dark:bg-dark-background/80 flex items-center justify-center p-page-margin"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDelete();
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-record-title"
            className="ssrl-sheet-enter w-full max-w-md rounded-lg border border-error/60 bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
          >
            <h2
              id="delete-record-title"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              {deletingRecord.isPendingOnly ? 'Remove pending record?' : 'Delete record?'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {deletingRecord.isPendingOnly
                ? 'This record is not in the sheet yet. It will be removed from the pending queue only.'
                : 'Delete this record? It will be removed from the Google Sheet, including its corrections. This cannot be undone.'}
            </p>

            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Vehicle:{' '}
                </span>
                <span className="font-semibold uppercase">
                  {deletingRecord.vehicle ? deletingRecord.vehicle.toUpperCase() : '-'}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Date:{' '}
                </span>
                <span className="tabular-nums">{deletingRecord.date || '-'}</span>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Party:{' '}
                </span>
                <span className="uppercase">
                  {deletingRecord.party ? deletingRecord.party.toUpperCase() : '-'}
                </span>
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant pt-0.5">
                {SHEET.RECORD_ID_HEADER}: <span className="font-mono break-all">{deletingRecord.recordId}</span>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Type <span className="font-mono font-bold text-error">DELETE</span> to confirm
              </span>
              <input
                type="text"
                autoComplete="off"
                autoFocus
                value={deleteConfirmText}
                placeholder="DELETE"
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && deleteConfirmText === 'DELETE') {
                    confirmDelete();
                  }
                }}
                className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-mono text-body-md px-gutter-md focus:border-error focus:ring-1 focus:ring-error"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={closeDelete}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== 'DELETE'}
                onClick={confirmDelete}
                className="min-h-[44px] px-gutter-md rounded bg-error text-on-error font-label text-label-md disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
              >
                Yes, delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
