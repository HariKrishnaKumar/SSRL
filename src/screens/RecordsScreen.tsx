import React, { useEffect, useMemo, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { DateInputField } from '../components/DateInputField';
import { TripRecordFormCards } from '../components/TripRecordFormCards';
import { SyncFeedback } from '../components/SyncFeedback';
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
import { formatINR } from '../utils/format';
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

export const RecordsScreen: React.FC<RecordsScreenProps> = ({
  resolvedTheme,
  latestRecords,
  sheetLoading,
  sheetError,
  lastUpdated,
  pendingQueue,
  onRefreshSheet,
  onSheetUpdated,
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
  const [editShowErrors, setEditShowErrors] = useState(false);
  const [editSyncState, setEditSyncState] = useState<SyncState>('idle');
  const [editSyncMsg, setEditSyncMsg] = useState('');
  const [editSyncErr, setEditSyncErr] = useState('');
  const [editLastPayload, setEditLastPayload] = useState<TripRecordPayload | null>(null);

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
    setEditingRecord(rec);
    setEditForm(sheetRecordToForm(rec));
    setEditShowErrors(false);
    setEditSyncState('idle');
    setEditSyncMsg('');
    setEditSyncErr('');
    setEditLastPayload(null);
  };

  const closeEdit = () => {
    setEditingRecord(null);
    setEditForm(null);
    setEditSyncState('idle');
  };

  const submitCorrection = async (payload: TripRecordPayload) => {
    setEditLastPayload(payload);
    setEditSyncState('sending');
    setEditSyncMsg('Submitting correction row...');
    setEditSyncErr('');
    const res = await submitAndVerifyTripRecord(payload, (msg) => setEditSyncMsg(msg));
    onQueueChanged();
    if (res.status === 'synced') {
      if (res.rows) onSheetUpdated(res.rows);
      else onRefreshSheet();
      setEditSyncState('synced');
      setEditSyncMsg(`Correction saved for ${payload.recordId}`);
    } else {
      setEditSyncState('failed');
      setEditSyncErr(res.reason || 'Correction row not confirmed in sheet.');
    }
  };

  const handleSaveCorrection = async () => {
    if (!editingRecord || !editForm || editSyncState === 'sending') return;
    const errs = validateTripForm(editForm);
    if (Object.keys(errs).length > 0) {
      setEditShowErrors(true);
      return;
    }
    const payload = formToTripPayload(editForm, editingRecord.recordId, 'Correction');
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

        {/* Summary bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-md">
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
          <div className="flex flex-col gap-gutter-sm" aria-label="Loading records">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="ssrl-skeleton rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-2 flex-1">
                  <div className="h-4 w-32 rounded bg-light-surface-container dark:bg-dark-surface-container" />
                  <div className="h-3 w-48 rounded bg-light-surface-container dark:bg-dark-surface-container" />
                </div>
                <div className="h-5 w-20 rounded bg-light-surface-container dark:bg-dark-surface-container" />
              </div>
            ))}
          </div>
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
              {filtered.map((rec) => (
                <button
                  key={rec.recordId}
                  type="button"
                  onClick={() => openEdit(rec)}
                  className="text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm flex flex-col gap-gutter-xs hover:border-primary"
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
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono truncate">{rec.recordId}</span>
                      {rec.action === 'Correction' && (
                        <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label shrink-0">
                          Corrected
                        </span>
                      )}
                    </div>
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
                </button>
              ))}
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
                        {rec.action === 'Correction' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                            Correction
                          </span>
                        ) : (
                          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            New
                          </span>
                        )}
                      </td>
                      <td className="py-gutter-sm px-gutter-md text-right whitespace-nowrap">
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      {/* Edit / Correction Modal */}
      {editingRecord && editForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit trip record"
          className="ssrl-fade-enter fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto p-page-margin md:p-gutter-xl"
        >
          <div className="ssrl-sheet-enter w-full max-w-4xl rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background shadow-lg p-gutter-lg flex flex-col gap-gutter-lg my-auto">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-background dark:text-dark-on-background">
                  Edit trip record
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Record ID: <span className="font-mono">{editingRecord.recordId}</span> · Saves a new Correction row without modifying the original.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit dialog"
                onClick={closeEdit}
                className="min-h-[40px] min-w-[40px] rounded inline-flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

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
                      closeEdit();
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
                  onClick={closeEdit}
                  className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
                >
                  Close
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
                    {editSyncState === 'sending' ? 'Saving...' : 'Save correction'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
