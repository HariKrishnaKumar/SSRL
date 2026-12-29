import { ACTION, FIELD } from '../config/keys';
import { FIXED_FROM_LOCATION } from '../types/invoice';
import { SheetTripRecord, parseMoneySafe } from '../types/tripRecord';
import { normalizeId } from './normalize';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const NO_VEHICLE_LABEL = 'NO VEHICLE';

export interface MonthlyCommissionResult {
  total: number;
  count: number;
  month: string;
}

export interface CommissionTripDetail {
  recordId: string;
  date: string;
  party: string;
  route: string;
  tripAmount: number;
  commission: number;
}

export interface VehicleCommission {
  vehicle: string; // normalized, uppercase (or "NO VEHICLE")
  party: string; // party on the most recent trip for this vehicle
  total: number; // sum of commission for this vehicle this month
  trips: CommissionTripDetail[];
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function parseTripDate(rawDate: string): { month: number; year: number; ms: number } | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((rawDate || '').trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return { month: month - 1, year, ms: dt.getTime() };
}

function readStringField(rec: SheetTripRecord, fieldKey: string, fallback: string): string {
  const asRecord = rec as unknown as Record<string, unknown>;
  const val = asRecord[fieldKey];
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  return fallback || '';
}

function readMoneyField(rec: SheetTripRecord, fieldKey: string, fallback: string): number {
  const raw = readStringField(rec, fieldKey, fallback);
  if (!raw || raw.trim().toLowerCase() === 'nil') return 0;
  const val = parseMoneySafe(raw);
  return Number.isFinite(val) ? val : 0;
}

function shouldSkipRecord(rec: SheetTripRecord): boolean {
  if (rec.action === ACTION.DELETED) return true;
  if (rec.isPendingOnly) return true;
  if (rec.optimisticStatus === 'failed' || rec.optimisticStatus === 'syncing') return true;
  const asRecord = rec as unknown as Record<string, unknown>;
  const status = typeof asRecord.status === 'string' ? asRecord.status.trim().toLowerCase() : '';
  if (status === 'failed' || status === 'pending' || status === 'deleted') return true;
  return false;
}

interface FilteredMonthlyRecord {
  rec: SheetTripRecord;
  tripDateMs: number;
  dateStr: string;
  vehicleKey: string;
  party: string;
  route: string;
  tripAmount: number;
  commission: number;
}

function getFilteredMonthlyRecords(
  records: SheetTripRecord[],
  referenceDate: Date
): FilteredMonthlyRecord[] {
  const targetMonth = referenceDate.getMonth();
  const targetYear = referenceDate.getFullYear();

  // Deduplicate defensively to latest version per Record ID
  const latestMap = new Map<string, SheetTripRecord>();
  for (const r of records) {
    const id = normalizeId(r.recordId);
    const prev = latestMap.get(id);
    if (
      !prev ||
      r.timestampMs > prev.timestampMs ||
      (r.timestampMs === prev.timestampMs && r.rowIndex >= prev.rowIndex)
    ) {
      latestMap.set(id, r);
    }
  }

  const out: FilteredMonthlyRecord[] = [];
  for (const rec of latestMap.values()) {
    if (shouldSkipRecord(rec)) continue;
    const dateStr = readStringField(rec, FIELD.DATE, rec.date).trim();
    const parsedDate = parseTripDate(dateStr);
    if (!parsedDate) continue;
    if (parsedDate.month !== targetMonth || parsedDate.year !== targetYear) continue;

    const rawVeh = normalizeId(readStringField(rec, FIELD.VEHICLE, rec.vehicle));
    const isMissingVeh = !rawVeh || rawVeh === 'NIL' || rawVeh === '-';
    const vehicleKey = isMissingVeh ? NO_VEHICLE_LABEL : rawVeh;

    const rawParty = readStringField(rec, FIELD.PARTY, rec.party).trim();
    const party = !rawParty || rawParty.toLowerCase() === 'nil' ? '-' : rawParty.toUpperCase();

    const rawTo = readStringField(rec, FIELD.TO, rec.to).trim();
    const toUpper = !rawTo || rawTo.toLowerCase() === 'nil' ? '-' : rawTo.toUpperCase();
    const route = `${FIXED_FROM_LOCATION} → ${toUpper}`;

    const tripAmount = round2(readMoneyField(rec, FIELD.TRIP_AMOUNT, rec.tripAmount));
    const commission = round2(readMoneyField(rec, FIELD.COMMISSION, rec.commission));

    out.push({
      rec,
      tripDateMs: parsedDate.ms,
      dateStr,
      vehicleKey,
      party,
      route,
      tripAmount,
      commission,
    });
  }

  return out;
}

/**
 * Computes total commission for the calendar month of referenceDate
 * using the latest version of each Record ID and the trip Date (DD/MM/YYYY).
 * Skips any record whose status is Failed, Pending, or Deleted.
 */
export function getMonthlyCommission(
  records: SheetTripRecord[],
  referenceDate: Date = new Date()
): MonthlyCommissionResult {
  const month = `${MONTH_NAMES[referenceDate.getMonth()]} ${referenceDate.getFullYear()}`;
  const filtered = getFilteredMonthlyRecords(records, referenceDate);
  const total = round2(filtered.reduce((acc, item) => acc + item.commission, 0));

  return {
    total,
    count: filtered.length,
    month,
  };
}

/**
 * Groups the current month's filtered commission records by normalized vehicle number.
 * Vehicles are sorted by total commission descending (NO VEHICLE always last).
 * Trips inside each vehicle are sorted by trip date ascending (oldest first).
 * Logs a console warning if the sum of vehicle totals differs from getMonthlyCommission().total.
 */
export function getCommissionBreakdown(
  records: SheetTripRecord[],
  referenceDate: Date = new Date()
): VehicleCommission[] {
  const filtered = getFilteredMonthlyRecords(records, referenceDate);
  const groups = new Map<string, FilteredMonthlyRecord[]>();

  for (const item of filtered) {
    const existing = groups.get(item.vehicleKey);
    if (existing) {
      existing.push(item);
    } else {
      groups.set(item.vehicleKey, [item]);
    }
  }

  const breakdown: VehicleCommission[] = [];

  for (const [vehicle, items] of groups.entries()) {
    // Sort oldest first by trip date (tie-break by timestampMs, then rowIndex)
    items.sort(
      (a, b) =>
        a.tripDateMs - b.tripDateMs ||
        a.rec.timestampMs - b.rec.timestampMs ||
        a.rec.rowIndex - b.rec.rowIndex
    );

    const mostRecent = items[items.length - 1];
    const total = round2(items.reduce((acc, item) => acc + item.commission, 0));

    breakdown.push({
      vehicle,
      party: mostRecent.party,
      total,
      trips: items.map((item) => ({
        recordId: normalizeId(item.rec.recordId),
        date: item.dateStr,
        party: item.party,
        route: item.route,
        tripAmount: item.tripAmount,
        commission: item.commission,
      })),
    });
  }

  // Highest commission first; "NO VEHICLE" always at the bottom
  breakdown.sort((a, b) => {
    const aMissing = a.vehicle === NO_VEHICLE_LABEL;
    const bMissing = b.vehicle === NO_VEHICLE_LABEL;
    if (aMissing !== bMissing) return aMissing ? 1 : -1;
    if (b.total !== a.total) return b.total - a.total;
    return a.vehicle.localeCompare(b.vehicle);
  });

  const sumVehicles = round2(breakdown.reduce((acc, v) => acc + v.total, 0));
  const cardTotal = round2(filtered.reduce((acc, item) => acc + item.commission, 0));
  if (Math.abs(sumVehicles - cardTotal) > 0.001) {
    console.warn(
      `[SSRL Commission] Vehicle breakdown sum (${sumVehicles}) does not match monthly total (${cardTotal}).`
    );
  }

  return breakdown;
}
