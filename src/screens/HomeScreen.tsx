import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { PendingRecordsSection } from '../components/PendingRecordsSection';
import { ProfileMenu, loadProfileName } from '../components/ProfileMenu';
import { SkeletonCardList } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import { InvoiceDraft } from '../types/invoice';
import { PendingQueueItem, SheetTripRecord } from '../types/tripRecord';
import { SubmitResult } from '../utils/sheets';
import {
  NO_VEHICLE_LABEL,
  VehicleCommission,
  getCommissionBreakdown,
  getMonthlyCommission,
} from '../utils/commission';
import { formatINR } from '../utils/format';

interface HomeScreenProps {
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onOpenSettings: () => void;
  onRequestClear: () => void;
  onStartManual: () => void;
  onBillVehicle: (vehicle: string) => void;
  onStartTripInvoice: () => void;
  onStartBulkEntry: () => void;
  onOpenRecords: () => void;
  onOpenCommission: () => void;
  onStartUpload: () => void;
  onSyncNow: () => void;
  pendingCount: number;
  pendingQueue: PendingQueueItem[];
  recentRecords: SheetTripRecord[];
  sheetLoading: boolean;
  sheetError: string;
  sheetUpdatedAt: string | null;
  onPushQueueItem: (
    item: PendingQueueItem,
    onStatus?: (msg: string) => void
  ) => Promise<SubmitResult>;
  onRemoveQueueItem: (queueId: string) => void;
  onRetryOptimistic?: (rec: SheetTripRecord) => void;
  savedDraft: InvoiceDraft | null;
  onContinueDraft: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayDDMMYYYY(dt: Date): string {
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  resolvedTheme,
  onOpenTheme,
  onOpenSettings,
  onRequestClear,
  onStartManual,
  onBillVehicle,
  onStartTripInvoice,
  onStartBulkEntry,
  onOpenRecords,
  onOpenCommission,
  onStartUpload,
  onSyncNow,
  pendingCount,
  pendingQueue,
  recentRecords,
  sheetLoading,
  sheetError,
  sheetUpdatedAt,
  onPushQueueItem,
  onRemoveQueueItem,
  onRetryOptimistic,
  savedDraft,
  onContinueDraft,
  canInstall,
  onInstallApp,
}) => {
  const toast = useToast();
  const [profileName, setProfileName] = useState<string>(() => loadProfileName());
  const [referenceDate, setReferenceDate] = useState<Date>(() => new Date());
  const [expandedVehicles, setExpandedVehicles] = useState<Record<string, boolean>>({});

  // Automatically roll over monthly commission at midnight on the 1st (no reload needed)
  useEffect(() => {
    const checkRollover = () => {
      const curr = new Date();
      setReferenceDate((prev) =>
        prev.getFullYear() !== curr.getFullYear() ||
        prev.getMonth() !== curr.getMonth() ||
        prev.getDate() !== curr.getDate()
          ? curr
          : prev
      );
    };
    const intervalId = window.setInterval(checkRollover, 60000);
    // Also schedule a precise check just after next midnight (clamped to 24h to avoid 32-bit timer overflow)
    const nowDt = new Date();
    const nextMidnight = new Date(
      nowDt.getFullYear(),
      nowDt.getMonth(),
      nowDt.getDate() + 1,
      0,
      0,
      1
    );
    const delay = Math.min(nextMidnight.getTime() - nowDt.getTime(), 24 * 60 * 60 * 1000);
    const timeoutId = window.setTimeout(checkRollover, Math.max(1000, delay));
    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [referenceDate]);

  const prevLoadingRef = useRef<boolean>(sheetLoading);
  const lastErrorRef = useRef<string>('');

  // Show toast notifications strictly from existing sheet sync state (zero new network calls)
  useEffect(() => {
    const wasLoading = prevLoadingRef.current;
    prevLoadingRef.current = sheetLoading;

    if (sheetError) {
      if (sheetError !== lastErrorRef.current) {
        lastErrorRef.current = sheetError;
        toast.error(sheetError);
      }
      return;
    }

    lastErrorRef.current = '';
    if (wasLoading && !sheetLoading && sheetUpdatedAt) {
      toast.success('Records synced');
    }
  }, [sheetLoading, sheetError, sheetUpdatedAt, toast]);

  const greeting = getGreeting(referenceDate.getHours());
  const todayText = formatTodayDDMMYYYY(referenceDate);

  const summary = useMemo(() => {
    const totalAmount = Math.round(
      recentRecords.reduce((acc, r) => acc + (Number.isFinite(r.totalNum) ? r.totalNum : 0), 0) * 100
    ) / 100;
    return {
      count: recentRecords.length,
      totalAmount,
    };
  }, [recentRecords]);

  const monthlyCommission = useMemo(
    () => getMonthlyCommission(recentRecords, referenceDate),
    [recentRecords, referenceDate]
  );

  const vehicleBreakdown = useMemo(
    () => getCommissionBreakdown(recentRecords, referenceDate),
    [recentRecords, referenceDate]
  );

  const toggleVehicleExpanded = (vehicleKey: string) => {
    setExpandedVehicles((prev) => ({ ...prev, [vehicleKey]: !prev[vehicleKey] }));
  };

  const handleCopyVehicleSummary = async (item: VehicleCommission) => {
    const lines = [
      `S.S.S.R.L Commission Summary — ${monthlyCommission.month}`,
      `Vehicle: ${item.vehicle}`,
      `Party: ${item.party}`,
      '',
      ...item.trips.map(
        (t, idx) =>
          `${idx + 1}. ${t.date} | ${t.route} | Trip: ${formatINR(t.tripAmount)} | Comm.: ${formatINR(t.commission)}`
      ),
      '',
      `Total Commission: ${formatINR(item.total)}`,
    ];
    const text = lines.join('\n');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('Copy command failed');
      }
      toast.success(`Copied summary for ${item.vehicle}`);
    } catch {
      toast.error('Could not copy summary. Please try again.');
    }
  };

  const avgCommissionPerTrip =
    monthlyCommission.count > 0
      ? Math.round((monthlyCommission.total / monthlyCommission.count + Number.EPSILON) * 100) / 100
      : 0;

  const showStatsSkeleton = sheetLoading && recentRecords.length === 0;

  return (
    <div className="min-h-screen flex flex-col justify-between max-w-full mx-auto">
      <div>
        <AppHeader
          activeStep={0}
          resolvedTheme={resolvedTheme}
          onOpenTheme={onOpenTheme}
          pendingCount={pendingCount}
          onOpenRecords={onOpenRecords}
          onOpenCommission={onOpenCommission}
          maxWidthClass="md:max-w-3xl lg:max-w-5xl"
          rightSlot={
            <ProfileMenu
              name={profileName}
              onSaveName={setProfileName}
              onOpenTheme={onOpenTheme}
              onOpenSettings={onOpenSettings}
              hasSavedDraft={Boolean(savedDraft)}
              onResetDraft={onRequestClear}
            />
          }
        />

        <main className="w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl flex flex-col gap-gutter-lg md:gap-gutter-xl">
          {/* 1. Greeting Card */}
          <section
            aria-label="Welcome"
            className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-label text-[11px] uppercase tracking-[0.08em] text-primary font-semibold">
                  S.S.S.R.L Dashboard
                </span>
                <span className="text-light-outline-variant dark:text-dark-outline-variant" aria-hidden="true">
                  •
                </span>
                <span className="font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {todayText}
                </span>
              </div>
              <h1
                className="font-headline text-headline-md md:text-headline-lg text-light-on-surface dark:text-dark-on-surface tracking-tight text-balance"
                data-design-text-token="headline-lg"
              >
                {greeting}, {profileName || 'Admin'}
              </h1>
              <p className="font-body text-body-sm md:text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Manage transport trips, commission statements, and printable invoices.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="min-h-[36px] px-3 rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm inline-flex items-center gap-1.5 tabular-nums border border-warning/40 transition-colors duration-150"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    cloud_off
                  </span>
                  <span>{pendingCount} pending</span>
                </button>
              ) : (
                <span className="min-h-[34px] px-3 rounded-full bg-light-primary-container/70 dark:bg-dark-primary-container/70 text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm inline-flex items-center gap-1.5 border border-primary/25">
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                  <span>{sheetUpdatedAt ? 'Synced' : 'Ready'}</span>
                </span>
              )}
            </div>
          </section>

          {/* 2. Two Large Primary Action Cards (side by side on desktop, stacked on mobile) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md md:gap-gutter-lg">
            {/* Commission Invoice */}
            <button
              type="button"
              onClick={onStartManual}
              data-component-id="card-interactive"
              data-component-type="card"
              data-component-variant="interactive"
              className="group w-full text-left rounded-2xl border border-primary/70 bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm hover:shadow-md hover:border-primary transition-all duration-150 ease-out active:scale-[0.99] flex flex-col justify-between gap-gutter-lg min-h-[168px]"
            >
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="w-12 h-12 rounded-2xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                    receipt_long
                  </span>
                </div>
                <span
                  className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:bg-primary group-hover:text-on-primary inline-flex items-center justify-center transition-colors duration-150 shrink-0"
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Commission Invoice
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Invoice by vehicle, last trips or date range
                </p>
              </div>
            </button>

            {/* Trip Invoice */}
            <button
              type="button"
              onClick={onStartTripInvoice}
              data-component-id="card-interactive"
              data-component-type="card"
              data-component-variant="interactive"
              className="group w-full text-left rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm hover:shadow-md hover:border-primary transition-all duration-150 ease-out active:scale-[0.99] flex flex-col justify-between gap-gutter-lg min-h-[168px]"
            >
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="w-12 h-12 rounded-2xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                    description
                  </span>
                </div>
                <span
                  className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:bg-primary group-hover:text-on-primary inline-flex items-center justify-center transition-colors duration-150 shrink-0"
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Trip Invoice
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Create or edit a trip invoice
                </p>
              </div>
            </button>
          </div>

          {/* 3. Trip Records Summary Card + Quick Actions Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md md:gap-gutter-lg items-stretch">
            {/* Trip Records Summary Card */}
            <section
              aria-label="Trip records summary"
              className="lg:col-span-7 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-md min-h-[160px]"
            >
              <div className="flex items-start justify-between gap-gutter-sm flex-wrap">
                <div className="flex items-center gap-gutter-sm">
                  <div className="w-10 h-10 rounded-xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      table_rows
                    </span>
                  </div>
                  <div>
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Trip records
                    </h2>
                    <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Live summary from your sheet
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenRecords}
                  className="min-h-[40px] px-gutter-md rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.98] shrink-0"
                >
                  <span>View records</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
              </div>

              {showStatsSkeleton ? (
                <div className="grid grid-cols-2 gap-gutter-md pt-1" aria-label="Loading totals">
                  <div className="ssrl-skeleton rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-2">
                    <div className="h-3 w-20 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-7 w-14 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                  <div className="ssrl-skeleton rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-2">
                    <div className="h-3 w-24 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-7 w-32 max-w-full rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md pt-1">
                  <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm sm:p-gutter-md min-w-0">
                    <span className="block font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Total records
                    </span>
                    <span className="block mt-1 font-headline text-headline-md md:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {summary.count}
                    </span>
                  </div>
                  <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm sm:p-gutter-md min-w-0">
                    <span className="block font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Total amount
                    </span>
                    <span className="block mt-1 font-headline text-[18px] sm:text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums break-words">
                      {formatINR(summary.totalAmount)}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Quick Actions Card */}
            <section
              aria-label="Quick actions"
              className="lg:col-span-5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-0.5">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Quick actions
                </h2>
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Common shortcuts
                </p>
              </div>

              <div className="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm">
                <button
                  type="button"
                  onClick={onStartManual}
                  className="min-h-[84px] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container hover:border-primary hover:bg-light-primary-container/40 dark:hover:bg-dark-primary-container/40 p-2 sm:p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-all duration-150 active:scale-[0.97]"
                >
                  <span className="w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      add
                    </span>
                  </span>
                  <span className="font-label text-[11px] sm:text-label-sm leading-tight text-light-on-surface dark:text-dark-on-surface">
                    Add trip
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onStartBulkEntry}
                  className="min-h-[84px] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container hover:border-primary hover:bg-light-primary-container/40 dark:hover:bg-dark-primary-container/40 p-2 sm:p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-all duration-150 active:scale-[0.97]"
                >
                  <span className="w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      playlist_add
                    </span>
                  </span>
                  <span className="font-label text-[11px] sm:text-label-sm leading-tight text-light-on-surface dark:text-dark-on-surface">
                    Bulk entry
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onSyncNow}
                  className="min-h-[84px] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container hover:border-primary hover:bg-light-primary-container/40 dark:hover:bg-dark-primary-container/40 p-2 sm:p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-all duration-150 active:scale-[0.97]"
                >
                  <span className="w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center shrink-0">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        sheetLoading ? 'ssrl-spinner' : ''
                      }`}
                      aria-hidden="true"
                    >
                      sync
                    </span>
                  </span>
                  <span className="font-label text-[11px] sm:text-label-sm leading-tight text-light-on-surface dark:text-dark-on-surface">
                    Sync now
                  </span>
                </button>
              </div>
            </section>
          </div>

          {/* 3b. Commission to Collect Card (directly below Trip records) */}
          <section
            aria-label="Commission to collect"
            className="rounded-2xl border border-primary/50 bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md min-h-[168px]"
          >
            <div className="flex items-start justify-between gap-gutter-sm flex-wrap">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <div className="w-10 h-10 rounded-xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    account_balance_wallet
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Commission to collect
                  </h2>
                  <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {monthlyCommission.month} · resets on the 1st
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartManual}
                className="min-h-[40px] px-gutter-md rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.98] shrink-0"
              >
                <span>View commission</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>

            {showStatsSkeleton ? (
              <div className="flex flex-col gap-gutter-md pt-1" aria-label="Loading monthly commission">
                <div className="ssrl-skeleton h-9 w-44 max-w-full rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md">
                  <div className="ssrl-skeleton rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-2">
                    <div className="h-3 w-24 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-6 w-12 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                  <div className="ssrl-skeleton rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-2">
                    <div className="h-3 w-28 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-6 w-24 max-w-full rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-gutter-md pt-1">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="font-headline text-[28px] sm:text-[32px] font-bold leading-tight text-light-on-surface dark:text-dark-on-surface tabular-nums break-words">
                    {formatINR(monthlyCommission.total)}
                  </span>
                  {monthlyCommission.count === 0 && (
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No trips this month yet
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md md:min-w-[320px]">
                  <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm sm:p-gutter-md min-w-0">
                    <span className="block font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Trips this month
                    </span>
                    <span className="block mt-1 font-title text-title-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {monthlyCommission.count}
                    </span>
                  </div>
                  <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm sm:p-gutter-md min-w-0">
                    <span className="block font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Average per trip
                    </span>
                    <span className="block mt-1 font-title text-body-md sm:text-title-md font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums break-words">
                      {formatINR(avgCommissionPerTrip)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Collect from vehicles (proof breakdown; hidden when no trips this month) */}
            {!showStatsSkeleton && vehicleBreakdown.length > 0 && (
              <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant font-semibold">
                    Collect from vehicles
                  </h3>
                  <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {vehicleBreakdown.length} {vehicleBreakdown.length === 1 ? 'vehicle' : 'vehicles'}
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  {vehicleBreakdown.map((item) => {
                    const isExpanded = Boolean(expandedVehicles[item.vehicle]);
                    const isNoVehicle = item.vehicle === NO_VEHICLE_LABEL;
                    const tripCountLabel = `${item.trips.length} ${
                      item.trips.length === 1 ? 'trip' : 'trips'
                    }`;

                    return (
                      <div
                        key={item.vehicle}
                        className={`rounded-xl border transition-colors duration-150 overflow-hidden ${
                          isNoVehicle
                            ? 'border-warning/60 bg-light-warning-container/25 dark:bg-dark-warning-container/20'
                            : isExpanded
                            ? 'border-primary/60 bg-light-surface-container-low/70 dark:bg-dark-surface-container/70'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleVehicleExpanded(item.vehicle)}
                          className="w-full min-h-[56px] px-gutter-sm sm:px-gutter-md py-gutter-sm text-left flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-150"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-body-md font-bold text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-1.5 uppercase">
                              {isNoVehicle && (
                                <span
                                  className="material-symbols-outlined text-[18px] text-warning shrink-0"
                                  aria-hidden="true"
                                >
                                  warning
                                </span>
                              )}
                              <span className="truncate">{item.vehicle}</span>
                            </span>
                            <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase truncate">
                              {item.party}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-body text-[12px] sm:text-body-sm font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums text-right">
                              {tripCountLabel} · {formatINR(item.total)}
                            </span>
                            <span
                              className={`material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-150 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            >
                              expand_more
                            </span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-sm">
                            {/* Desktop proof table (full width) */}
                            <div className="hidden md:block">
                              <table className="w-full border-collapse text-left">
                                <thead>
                                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                                    <th className="py-1.5 pr-2 font-label text-[11px] uppercase tracking-[0.04em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                      Date
                                    </th>
                                    <th className="py-1.5 px-2 font-label text-[11px] uppercase tracking-[0.04em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                      Route
                                    </th>
                                    <th className="py-1.5 px-2 font-label text-[11px] uppercase tracking-[0.04em] text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                                      Trip amount
                                    </th>
                                    <th className="py-1.5 pl-2 font-label text-[11px] uppercase tracking-[0.04em] text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                                      Commission
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                                  {item.trips.map((trip) => (
                                    <tr key={trip.recordId}>
                                      <td className="py-1.5 pr-2 font-body text-body-sm tabular-nums text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                                        {trip.date}
                                      </td>
                                      <td className="py-1.5 px-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                                        {trip.route}
                                      </td>
                                      <td className="py-1.5 px-2 font-body text-body-sm tabular-nums text-right text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                                        {formatINR(trip.tripAmount)}
                                      </td>
                                      <td className="py-1.5 pl-2 font-body text-body-sm font-semibold tabular-nums text-right text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                                        {formatINR(trip.commission)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot>
                                  <tr className="border-t-2 border-light-outline-variant dark:border-dark-outline-variant">
                                    <td
                                      colSpan={3}
                                      className="py-2 pr-2 font-label text-label-sm uppercase text-light-on-surface dark:text-dark-on-surface"
                                    >
                                      Total ({tripCountLabel})
                                    </td>
                                    <td className="py-2 pl-2 font-title text-body-md font-bold tabular-nums text-right text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                                      {formatINR(item.total)}
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>

                            {/* Mobile stacked proof rows (no horizontal scrolling) */}
                            <div className="md:hidden flex flex-col divide-y divide-light-outline-variant/70 dark:divide-dark-outline-variant/70">
                              {item.trips.map((trip) => (
                                <div key={trip.recordId} className="py-2 flex flex-col gap-0.5">
                                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                    <span className="font-body text-[12px] font-medium tabular-nums text-light-on-surface dark:text-dark-on-surface">
                                      {trip.date}
                                    </span>
                                    <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
                                      {trip.route}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[12px]">
                                    <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                      Trip: {formatINR(trip.tripAmount)}
                                    </span>
                                    <span className="font-title font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                                      Comm.: {formatINR(trip.commission)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                              <div className="pt-2 flex items-center justify-between gap-2">
                                <span className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                  Total ({tripCountLabel})
                                </span>
                                <span className="font-title text-body-md font-bold tabular-nums text-light-on-surface dark:text-dark-on-surface">
                                  {formatINR(item.total)}
                                </span>
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="pt-1 flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
                              <button
                                type="button"
                                onClick={() => onBillVehicle(item.vehicle)}
                                className="min-h-[40px] px-gutter-md rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-label text-label-sm inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.98]"
                              >
                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                  receipt_long
                                </span>
                                <span>Bill this vehicle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCopyVehicleSummary(item)}
                                className="min-h-[40px] px-gutter-md rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:border-primary font-label text-label-sm inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.98]"
                              >
                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                  content_copy
                                </span>
                                <span>Copy summary</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Secondary tools preserved cleanly */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <button
              type="button"
              onClick={onStartUpload}
              className="w-full text-left rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md sm:p-gutter-lg shadow-sm hover:border-primary transition-colors duration-150 flex items-center gap-gutter-md"
            >
              <div className="w-10 h-10 rounded-xl bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface flex items-center justify-center shrink-0">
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
                className="w-full text-left rounded-2xl border border-primary/60 bg-light-surface dark:bg-dark-surface p-gutter-md sm:p-gutter-lg shadow-sm hover:border-primary transition-colors duration-150 flex items-center gap-gutter-md"
              >
                <div className="w-10 h-10 rounded-xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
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

          {/* Recent trips summary (skeleton during initial load, reserved spacing) */}
          <section
            aria-label="Recent trips"
            className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md min-h-[140px]"
          >
            <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Recent trips
              </h2>
              <button
                type="button"
                onClick={onOpenRecords}
                className="font-label text-label-md text-primary hover:underline"
              >
                View all
              </button>
            </div>
            {sheetLoading && recentRecords.length === 0 ? (
              <SkeletonCardList count={3} compact />
            ) : recentRecords.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No recent trip records loaded yet.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                {recentRecords.slice(0, 3).map((rec) => (
                  <div
                    key={rec.recordId}
                    className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm sm:p-gutter-md flex items-center justify-between gap-gutter-sm flex-wrap"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface uppercase truncate">
                        {rec.vehicle || '-'} · {rec.party || '-'}
                      </span>
                      <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {rec.date}
                      </span>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      {rec.optimisticStatus === 'syncing' && (
                        <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px] inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px] ssrl-spinner" aria-hidden="true">
                            progress_activity
                          </span>
                          Syncing
                        </span>
                      )}
                      {rec.optimisticStatus === 'synced' && (
                        <span className="px-2 py-0.5 rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-[11px] inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            check_circle
                          </span>
                          Synced
                        </span>
                      )}
                      {rec.optimisticStatus === 'failed' && (
                        <>
                          <span className="px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-[11px] inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                              cancel
                            </span>
                            Failed
                          </span>
                          {onRetryOptimistic && (
                            <button
                              type="button"
                              onClick={() => onRetryOptimistic(rec)}
                              className="min-h-[30px] px-2 rounded bg-error text-on-error font-label text-[11px]"
                            >
                              Retry
                            </button>
                          )}
                        </>
                      )}
                      <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatINR(rec.totalNum)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>

      <footer className="w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col items-center gap-gutter-md text-center">
        {canInstall && (
          <button
            type="button"
            onClick={onInstallApp}
            className="min-h-[44px] px-gutter-lg rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-150"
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
