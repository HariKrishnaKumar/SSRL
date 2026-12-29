import React, { useEffect, useMemo, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { DateInputField } from '../components/DateInputField';
import { SkeletonTableRows } from '../components/Skeleton';
import {
  SheetTripRecord,
  normalizeVehicleKey,
  parseDDMMYYYYToMs,
  toUpperKeepNil,
} from '../types/tripRecord';
import { FIXED_FROM_LOCATION } from '../types/invoice';
import { formatINR } from '../utils/format';

interface CommissionInvoiceScreenProps {
  resolvedTheme: 'light' | 'dark';
  latestRecords: SheetTripRecord[];
  sheetLoading: boolean;
  pendingCount: number;
  onRefreshSheet: () => void;
  onOpenTheme: () => void;
  onBack: () => void;
  onOpenRecords: () => void;
  onOpenAddRecord: () => void;
}

type LimitMode = 'last5' | 'last10' | 'lastN' | 'all';

function formatDateLocal(dt: Date): string {
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export const CommissionInvoiceScreen: React.FC<CommissionInvoiceScreenProps> = ({
  resolvedTheme,
  latestRecords,
  sheetLoading,
  pendingCount,
  onRefreshSheet,
  onOpenTheme,
  onBack,
  onOpenRecords,
  onOpenAddRecord,
}) => {
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [limitMode, setLimitMode] = useState<LimitMode>('all');
  const [limitN, setLimitN] = useState('15');
  const [lastNDays, setLastNDays] = useState('30');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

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

  useEffect(() => {
    onRefreshSheet();
    const id = window.setInterval(() => onRefreshSheet(), 60000);
    return () => window.clearInterval(id);
  }, [onRefreshSheet]);

  const uniqueVehicles = useMemo(() => {
    const map = new Map<string, string>();
    latestRecords.forEach((r) => {
      const k = normalizeVehicleKey(r.vehicle);
      if (k && !map.has(k)) map.set(k, r.vehicle);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [latestRecords]);

  const trips = useMemo(() => {
    if (dateRangeInvalid) return [];
    const vKey = normalizeVehicleKey(selectedVehicle);
    const toMs = toMsRaw !== null ? toMsRaw + 86399999 : null;

    let list = latestRecords.filter((r) => {
      if (vKey && !normalizeVehicleKey(r.vehicle).includes(vKey)) return false;
      if (fromMs !== null || toMs !== null) {
        const recMs = parseDDMMYYYYToMs(r.date) ?? r.timestampMs;
        if (fromMs !== null && recMs < fromMs) return false;
        if (toMs !== null && recMs > toMs) return false;
      }
      return true;
    });

    // Sort newest first so "Last 5 / Last 10 / Last N" takes the most recent trips
    list.sort((a, b) => {
      const am = parseDDMMYYYYToMs(a.date) ?? a.timestampMs;
      const bm = parseDDMMYYYYToMs(b.date) ?? b.timestampMs;
      return bm - am || b.rowIndex - a.rowIndex;
    });

    if (limitMode === 'last5') list = list.slice(0, 5);
    else if (limitMode === 'last10') list = list.slice(0, 10);
    else if (limitMode === 'lastN') {
      const n = Math.max(1, Number(limitN) || 1);
      list = list.slice(0, n);
    }

    return list;
  }, [latestRecords, selectedVehicle, limitMode, limitN, fromMs, toMsRaw, dateRangeInvalid]);

  const totals = useMemo(() => {
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
    return {
      count: trips.length,
      tripAmount: round2(trips.reduce((s, r) => s + r.tripAmountNum, 0)),
      halting: round2(trips.reduce((s, r) => s + r.haltingNum, 0)),
      advance: round2(trips.reduce((s, r) => s + r.advanceNum, 0)),
      balance: round2(trips.reduce((s, r) => s + r.balanceNum, 0)),
      commission: round2(trips.reduce((s, r) => s + r.commissionNum, 0)),
      mamul: round2(trips.reduce((s, r) => s + r.mamulNum, 0)),
      total: round2(trips.reduce((s, r) => s + r.totalNum, 0)),
    };
  }, [trips]);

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
        pendingCount={pendingCount}
        onOpenRecords={onOpenRecords}
        onOpenCommission={() => {}}
        maxWidthClass="md:max-w-5xl lg:max-w-6xl"
      />

      <main className="flex-1 w-full md:max-w-5xl lg:max-w-6xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl print:py-0 print:px-0 flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md flex-wrap print:hidden">
          <div>
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background">
              Commission invoice view
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Select or type a vehicle number to review trips and commission totals.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <button
              type="button"
              onClick={onOpenAddRecord}
              className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Add trip</span>
            </button>
            <button
              type="button"
              onClick={onRefreshSheet}
              disabled={sheetLoading}
              className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs"
            >
              <span className={`material-symbols-outlined text-[18px] ${sheetLoading ? 'ssrl-spinner' : ''}`}>
                refresh
              </span>
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-gutter-md rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md inline-flex items-center gap-gutter-xs"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Controls */}
        <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md md:p-gutter-lg shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm print:hidden">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Vehicle (dropdown or type)
            </span>
            <input
              type="text"
              list="commission-vehicle-options"
              value={selectedVehicle}
              placeholder="All vehicles"
              onChange={(e) => setSelectedVehicle(e.target.value.toUpperCase())}
              className={inputBase}
            />
            <datalist id="commission-vehicle-options">
              {uniqueVehicles.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Show trips
            </span>
            <select
              value={limitMode}
              onChange={(e) => setLimitMode(e.target.value as LimitMode)}
              className={inputBase}
            >
              <option value="all">All trips</option>
              <option value="last5">Last 5 trips</option>
              <option value="last10">Last 10 trips</option>
              <option value="lastN">Last N trips</option>
            </select>
          </label>

          {limitMode === 'lastN' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Number of trips (N)
              </span>
              <input
                type="number"
                min={1}
                value={limitN}
                onChange={(e) => setLimitN(e.target.value)}
                className={`${inputBase} tabular-nums`}
              />
            </label>
          )}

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
            <label className="flex flex-col gap-1 w-24 shrink-0">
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
          {dateRangeInvalid && (
            <p
              role="alert"
              className="sm:col-span-2 lg:col-span-4 font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
            >
              From date cannot be after To date.
            </p>
          )}
        </section>

        {/* Printable Commission Sheet */}
        <article className="relative overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface text-[#000000] p-gutter-md md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md print:border-0 print:shadow-none print:rounded-none print:p-2">
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
          >
            <img
              src="./icons/god_watermark.png"
              alt=""
              width={600}
              height={600}
              loading="lazy"
              decoding="async"
              className="w-[60%] max-w-[60%] aspect-square h-auto object-contain opacity-10"
            />
          </div>

          <header className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-gutter-sm border-b border-light-outline-variant">
            <div className="flex items-center gap-gutter-sm">
              <img
                src="./icons/ssrl_logo.webp"
                alt="SSRL Logo"
                width={44}
                height={44}
                loading="lazy"
                decoding="async"
                className="h-11 w-11 aspect-square object-contain shrink-0"
              />
              <div>
                <h2 className="font-title text-title-md font-bold text-[#000000]">
                  SRI SHIVASHAKTHI ROADLINES
                </h2>
                <p className="font-label text-[11px] text-[#000000]">
                  Commission Trip Statement · {selectedVehicle.trim() ? selectedVehicle.trim().toUpperCase() : 'All Vehicles'}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right font-body text-body-sm text-[#000000] tabular-nums">
              {totals.count} {totals.count === 1 ? 'trip' : 'trips'}
            </div>
          </header>

          {sheetLoading && latestRecords.length === 0 ? (
            <div className="relative z-10 py-gutter-sm">
              <SkeletonTableRows count={4} cols={6} />
            </div>
          ) : trips.length === 0 ? (
            <div className="relative z-10 py-gutter-xl flex flex-col items-center gap-gutter-sm text-center">
              <span
                className="material-symbols-outlined text-[32px] text-[#000000]/60"
                aria-hidden="true"
              >
                receipt_long
              </span>
              <p className="font-body text-body-md text-[#000000]">
                No trips match the selected vehicle and date range.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (selectedVehicle || customFrom || customTo) {
                    setSelectedVehicle('');
                    setCustomFrom('');
                    setCustomTo('');
                    setLimitMode('all');
                  } else {
                    onOpenAddRecord();
                  }
                }}
                className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant bg-light-surface text-[#000000] font-label text-label-md print:hidden"
              >
                {selectedVehicle || customFrom || customTo ? 'Clear filters' : 'Add trip'}
              </button>
            </div>
          ) : (
            <div className="relative z-10 w-full overflow-x-auto print:overflow-visible rounded border border-light-outline-variant bg-transparent">
              <table className="w-full min-w-0 border-collapse text-left bg-transparent">
                <thead className="border-b border-light-outline-variant bg-transparent">
                  <tr>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000]">Date</th>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000]">Vehicle</th>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000]">Party / Route</th>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000] text-right">Trip Amt</th>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000] text-right">Halting</th>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000] text-right">Comm.</th>
                    <th className="py-1.5 px-1.5 font-label text-[11px] text-[#000000] text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant bg-transparent">
                  {trips.map((r) => (
                    <tr key={r.recordId} className="bg-transparent">
                      <td className="py-1.5 px-1.5 font-body text-[11px] text-[#000000] tabular-nums whitespace-nowrap">
                        {r.date}
                      </td>
                      <td className="py-1.5 px-1.5 font-body text-[11px] text-[#000000] whitespace-nowrap uppercase">
                        {r.vehicle ? r.vehicle.toUpperCase() : '-'}
                      </td>
                      <td className="py-1.5 px-1.5 font-body text-[11px] text-[#000000] break-words uppercase">
                        {r.party ? r.party.toUpperCase() : '-'} ({FIXED_FROM_LOCATION} → {toUpperKeepNil(r.to)})
                      </td>
                      <td className="py-1.5 px-1.5 font-body text-[11px] text-[#000000] text-right tabular-nums whitespace-nowrap">
                        {formatINR(r.tripAmountNum)}
                      </td>
                      <td className="py-1.5 px-1.5 font-body text-[11px] text-[#000000] text-right tabular-nums whitespace-nowrap">
                        {formatINR(r.haltingNum)}
                      </td>
                      <td className="py-1.5 px-1.5 font-body text-[11px] text-[#000000] text-right tabular-nums whitespace-nowrap">
                        {formatINR(r.commissionNum)}
                      </td>
                      <td className="py-1.5 px-1.5 font-body text-[11px] font-semibold text-[#000000] text-right tabular-nums whitespace-nowrap">
                        {formatINR(r.totalNum)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals Summary */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant text-[#000000]">
            <div>
              <span className="block font-label text-[11px]">Trip Amount</span>
              <span className="font-title text-body-md font-semibold tabular-nums">
                {formatINR(totals.tripAmount)}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px]">Halting</span>
              <span className="font-title text-body-md font-semibold tabular-nums">
                {formatINR(totals.halting)}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px]">Advance</span>
              <span className="font-title text-body-md font-semibold tabular-nums">
                {formatINR(totals.advance)}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px]">Balance</span>
              <span className="font-title text-body-md font-semibold tabular-nums">
                {formatINR(totals.balance)}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px]">Commission</span>
              <span className="font-title text-body-md font-semibold tabular-nums">
                {formatINR(totals.commission)}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px]">Mamul</span>
              <span className="font-title text-body-md font-semibold tabular-nums">
                {formatINR(totals.mamul)}
              </span>
            </div>
            <div className="col-span-2 flex flex-col sm:items-end">
              <span className="block font-label text-label-sm">Total</span>
              <span className="font-headline text-headline-md font-bold tabular-nums">
                {formatINR(totals.total)}
              </span>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
};
