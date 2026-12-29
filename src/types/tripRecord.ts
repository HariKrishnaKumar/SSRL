import { ACTION } from '../config/keys';

export type TripRecordAction = (typeof ACTION)[keyof typeof ACTION];
export type SyncState = 'idle' | 'sending' | 'synced' | 'failed';

export interface TripRecordPayload {
  date: string; // DD/MM/YYYY
  vehicle: string;
  party: string;
  ownerName: string; // optional -> "nil"
  ownerNumber: string; // optional -> "nil"
  driverName: string; // optional -> "nil"
  driverNumber: string; // optional -> "nil"
  totalWeight: string; // optional -> "nil"
  totalWeightPerTon: string; // optional -> "nil"
  to: string; // optional -> "nil"
  tripAmount: string;
  halting: string; // optional -> "nil"
  commission: string;
  mamul: string; // optional -> "nil"
  advance: string; // optional -> "nil"
  total: string; // optional -> "nil"
  recordId: string;
  action: TripRecordAction;
}

export interface SheetTripRecord extends TripRecordPayload {
  /** Raw Google Forms timestamp string (column 0) */
  timestampRaw: string;
  /** Parsed ms epoch for choosing newest row per recordId */
  timestampMs: number;
  /** Row index inside the CSV response (tie-breaker: later row wins) */
  rowIndex: number;
  /** Parsed numeric helpers */
  tripAmountNum: number;
  haltingNum: number;
  commissionNum: number;
  mamulNum: number;
  advanceNum: number;
  balanceNum: number;
  totalNum: number;
  /** Optimistic UI sync indicator (not written to Google Sheet) */
  optimisticStatus?: 'syncing' | 'synced' | 'failed';
  optimisticAction?: 'save' | 'delete';
  optimisticError?: string;
  /** True when this record exists only in the local pending queue (not in sheet yet) */
  isPendingOnly?: boolean;
}

export function payloadToOptimisticRecord(
  payload: TripRecordPayload,
  optimisticStatus: 'syncing' | 'synced' | 'failed',
  optimisticError?: string
): SheetTripRecord {
  const tripAmountNum = parseMoneySafe(payload.tripAmount);
  const haltingNum = parseMoneySafe(payload.halting);
  const commissionNum = parseMoneySafe(payload.commission);
  const mamulNum = parseMoneySafe(payload.mamul);
  const advanceNum = parseMoneySafe(payload.advance);
  const balanceNum = Math.round((tripAmountNum + haltingNum - advanceNum) * 100) / 100;
  const totalNum =
    payload.total && payload.total.toLowerCase() !== 'nil'
      ? parseMoneySafe(payload.total)
      : Math.round((balanceNum - commissionNum - mamulNum) * 100) / 100;
  return {
    ...payload,
    timestampRaw: new Date().toISOString(),
    timestampMs: Date.now() + 1000,
    rowIndex: Number.MAX_SAFE_INTEGER - Math.floor(Math.random() * 1000),
    tripAmountNum,
    haltingNum,
    commissionNum,
    mamulNum,
    advanceNum,
    balanceNum,
    totalNum,
    optimisticStatus,
    optimisticError,
  };
}

export interface PendingQueueItem {
  queueId: string;
  payload: TripRecordPayload;
  createdAt: string;
  attempts: number;
  lastError: string;
  status?: 'pending' | 'failed';
}

export interface TripFormState {
  id: string;
  date: string; // DD/MM/YYYY
  vehicle: string;
  party: string;
  to: string;
  ownerName: string;
  ownerNumber: string;
  driverName: string;
  driverNumber: string;
  totalWeightEnabled: boolean;
  totalWeight: string;
  totalWeightPerTon: string;
  tripAmount: string;
  haltingEnabled: boolean;
  haltingDescription: string;
  haltingAmount: string;
  commission: string;
  mamulEnabled: boolean;
  mamulNote: string;
  mamulAmount: string;
  advanceEnabled: boolean;
  advanceAmount: string;
  totalOverride: string;
  totalManuallyEdited: boolean;
}

export interface TripFormErrors {
  date?: string;
  vehicle?: string;
  party?: string;
  ownerNumber?: string;
  driverNumber?: string;
  tripAmount?: string;
  haltingAmount?: string;
  commission?: string;
}

/**
 * Formats a vehicle number strictly into: AA 00 AA 0000 (e.g. KA 02 HT 1230).
 * Accepts only letters in letter slots and only digits in digit slots, uppercasing letters
 * and auto-inserting spaces as the user types.
 */
export function formatVehicleNumberInput(raw: string): string {
  const cleaned = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const slots: string[] = [];
  for (let i = 0; i < cleaned.length && slots.length < 10; i++) {
    const ch = cleaned[i];
    const pos = slots.length;
    const expectsLetter = pos < 2 || (pos >= 4 && pos < 6);
    if (expectsLetter) {
      if (/[A-Z]/.test(ch)) slots.push(ch);
    } else {
      if (/[0-9]/.test(ch)) slots.push(ch);
    }
  }
  const part1 = slots.slice(0, 2).join('');
  const part2 = slots.slice(2, 4).join('');
  const part3 = slots.slice(4, 6).join('');
  const part4 = slots.slice(6, 10).join('');
  return [part1, part2, part3, part4].filter(Boolean).join(' ');
}

export function isValidVehicleNumber(raw: string): boolean {
  return /^[A-Z]{2} \d{2} [A-Z]{2} \d{4}$/.test((raw || '').trim());
}

/** Accepts digits only, max 10 digits. */
export function sanitizePhoneInput(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 10);
}

/** Convert user text to uppercase; preserves empty/nil as literal 'nil' for sheet display. */
export function toUpperKeepNil(raw: string | undefined): string {
  const t = (raw || '').trim();
  if (!t || t.toLowerCase() === 'nil') return 'nil';
  return t.toUpperCase();
}

export function toUpperText(raw: string | undefined): string {
  return (raw || '').toUpperCase();
}

export function normalizeVehicleKey(vehicle: string): string {
  return (vehicle || '').replace(/\s+/g, '').toUpperCase();
}

export function normalizeSearchKey(text: string): string {
  return (text || '').replace(/\s+/g, '').toUpperCase();
}

export function generateRecordId(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `TR-${ts}-${rnd}`;
}

export function getTodayDisplay(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function createEmptyTripForm(): TripFormState {
  return {
    id: `row_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
    date: getTodayDisplay(),
    vehicle: '',
    party: '',
    to: '',
    ownerName: '',
    ownerNumber: '',
    driverName: '',
    driverNumber: '',
    totalWeightEnabled: false,
    totalWeight: '',
    totalWeightPerTon: '',
    tripAmount: '',
    haltingEnabled: false,
    haltingDescription: '',
    haltingAmount: '',
    commission: '',
    mamulEnabled: false,
    mamulNote: '',
    mamulAmount: '',
    advanceEnabled: false,
    advanceAmount: '',
    totalOverride: '',
    totalManuallyEdited: false,
  };
}

export function parseMoneySafe(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'nil' || trimmed === '-') return 0;
  // Extract first signed/unsigned decimal number (handles strings like "1500 (Night waiting)" or "Unloading: 500")
  const match = trimmed.replace(/[₹,]/g, '').match(/-?\d+(?:\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : 0;
}

export function computeTripFormTotals(form: TripFormState): {
  tripAmount: number;
  halting: number;
  advance: number;
  commission: number;
  mamul: number;
  balance: number;
  calculatedTotal: number;
  effectiveTotal: number;
} {
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const tripAmount = round2(Math.max(0, parseMoneySafe(form.tripAmount)));
  const halting = form.haltingEnabled
    ? round2(Math.max(0, parseMoneySafe(form.haltingAmount)))
    : 0;
  const advance = form.advanceEnabled
    ? round2(Math.max(0, parseMoneySafe(form.advanceAmount)))
    : 0;
  const commission = round2(Math.max(0, parseMoneySafe(form.commission)));
  const mamul = form.mamulEnabled
    ? round2(Math.max(0, parseMoneySafe(form.mamulAmount)))
    : 0;

  // Exact required formulas:
  // Balance = Trip Amount + Halting - Advance
  // Total = Balance - Commission - Mamul
  const balance = round2(tripAmount + halting - advance);
  const calculatedTotal = round2(balance - commission - mamul);
  const effectiveTotal =
    form.totalManuallyEdited && form.totalOverride.trim() !== ''
      ? round2(parseMoneySafe(form.totalOverride))
      : calculatedTotal;

  return {
    tripAmount,
    halting,
    advance,
    commission,
    mamul,
    balance,
    calculatedTotal,
    effectiveTotal,
  };
}

export function isValidDDMMYYYY(raw: string): boolean {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((raw || '').trim());
  if (!m) return false;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return false;
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

export function parseDDMMYYYYToMs(raw: string): number | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((raw || '').trim());
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt.getTime();
}

export function validateTripForm(form: TripFormState): TripFormErrors {
  const errs: TripFormErrors = {};
  if (!form.date.trim()) {
    errs.date = 'Date is required.';
  } else if (!isValidDDMMYYYY(form.date)) {
    errs.date = 'Use DD/MM/YYYY format.';
  }
  if (!form.vehicle.trim()) {
    errs.vehicle = 'Vehicle number is required.';
  } else if (!isValidVehicleNumber(form.vehicle)) {
    errs.vehicle = 'Use format AA 00 AA 0000 (e.g. KA 02 HT 1230).';
  }
  if (!form.party.trim()) {
    errs.party = 'Party name is required.';
  }
  const ownerPhone = sanitizePhoneInput(form.ownerNumber);
  if (ownerPhone.length > 0 && ownerPhone.length !== 10) {
    errs.ownerNumber = 'Owner number must be exactly 10 digits.';
  }
  const driverPhone = sanitizePhoneInput(form.driverNumber);
  if (driverPhone.length > 0 && driverPhone.length !== 10) {
    errs.driverNumber = 'Driver number must be exactly 10 digits.';
  }
  if (!form.tripAmount.trim()) {
    errs.tripAmount = 'Trip amount is required.';
  } else {
    const cleaned = form.tripAmount.replace(/[₹,\s]/g, '');
    if (!Number.isFinite(Number(cleaned)) || Number(cleaned) < 0) {
      errs.tripAmount = 'Enter a valid non-negative number.';
    }
  }
  if (form.haltingEnabled) {
    if (!form.haltingAmount.trim()) {
      errs.haltingAmount = 'Halting amount is required when Halting is on.';
    } else {
      const cleaned = form.haltingAmount.replace(/[₹,\s]/g, '');
      if (!Number.isFinite(Number(cleaned)) || Number(cleaned) < 0) {
        errs.haltingAmount = 'Enter a valid non-negative number.';
      }
    }
  }
  if (!form.commission.trim()) {
    errs.commission = 'Commission is required.';
  } else {
    const cleaned = form.commission.replace(/[₹,\s]/g, '');
    if (!Number.isFinite(Number(cleaned)) || Number(cleaned) < 0) {
      errs.commission = 'Enter a valid non-negative number.';
    }
  }
  return errs;
}

function nilIfEmptyUpper(val: string | undefined): string {
  const t = (val || '').trim();
  return t ? t.toUpperCase() : 'nil';
}

export function formToTripPayload(
  form: TripFormState,
  recordId: string,
  action: TripRecordAction
): TripRecordPayload {
  const totals = computeTripFormTotals(form);
  const haltingDesc = form.haltingDescription.trim().toUpperCase();
  const haltingVal = form.haltingEnabled
    ? haltingDesc
      ? `${totals.halting} (${haltingDesc})`
      : String(totals.halting)
    : 'nil';
  const mamulNote = form.mamulNote.trim().toUpperCase();
  const mamulVal = form.mamulEnabled
    ? mamulNote
      ? `${totals.mamul} (${mamulNote})`
      : String(totals.mamul)
    : 'nil';
  const advanceVal = form.advanceEnabled && form.advanceAmount.trim()
    ? String(totals.advance)
    : 'nil';

  const ownerNum = sanitizePhoneInput(form.ownerNumber);
  const driverNum = sanitizePhoneInput(form.driverNumber);

  return {
    date: form.date.trim(),
    vehicle: formatVehicleNumberInput(form.vehicle),
    party: form.party.trim().toUpperCase(),
    ownerName: nilIfEmptyUpper(form.ownerName),
    ownerNumber: ownerNum.length === 10 ? ownerNum : 'nil',
    driverName: nilIfEmptyUpper(form.driverName),
    driverNumber: driverNum.length === 10 ? driverNum : 'nil',
    totalWeight: form.totalWeightEnabled ? nilIfEmptyUpper(form.totalWeight) : 'nil',
    totalWeightPerTon: nilIfEmptyUpper(form.totalWeightPerTon),
    to: nilIfEmptyUpper(form.to),
    tripAmount: String(totals.tripAmount),
    halting: haltingVal,
    commission: String(totals.commission),
    mamul: mamulVal,
    advance: advanceVal,
    total: String(totals.effectiveTotal),
    recordId,
    action,
  };
}

function cleanNil(val: string): string {
  return (val || '').trim().toLowerCase() === 'nil' ? '' : (val || '').trim();
}

function splitAmountAndNote(raw: string): { amount: string; note: string; enabled: boolean } {
  const cleaned = cleanNil(raw);
  if (!cleaned || cleaned === '0' || cleaned === '0.00') {
    return { amount: '', note: '', enabled: false };
  }
  const m = cleaned.match(/^([+-]?\d+(?:\.\d+)?)\s*\((.*)\)$/);
  if (m) {
    return { amount: m[1], note: m[2].trim(), enabled: true };
  }
  const num = parseMoneySafe(cleaned);
  return { amount: num > 0 ? String(num) : cleaned, note: '', enabled: num > 0 };
}

export function sheetRecordToForm(rec: SheetTripRecord): TripFormState {
  const halting = splitAmountAndNote(rec.halting);
  const mamul = splitAmountAndNote(rec.mamul);
  const advanceClean = cleanNil(rec.advance);
  const advanceNum = parseMoneySafe(advanceClean);
  const wtClean = cleanNil(rec.totalWeight);
  const wtPerTonClean = cleanNil(rec.totalWeightPerTon);

  const form: TripFormState = {
    id: `edit_${rec.recordId}`,
    date: rec.date || getTodayDisplay(),
    vehicle: formatVehicleNumberInput(rec.vehicle || ''),
    party: (rec.party || '').toUpperCase(),
    to: cleanNil(rec.to).toUpperCase(),
    ownerName: cleanNil(rec.ownerName).toUpperCase(),
    ownerNumber: sanitizePhoneInput(cleanNil(rec.ownerNumber)),
    driverName: cleanNil(rec.driverName).toUpperCase(),
    driverNumber: sanitizePhoneInput(cleanNil(rec.driverNumber)),
    totalWeightEnabled: Boolean(wtClean),
    totalWeight: wtClean.toUpperCase(),
    totalWeightPerTon: wtPerTonClean.toUpperCase(),
    tripAmount: rec.tripAmount && rec.tripAmount !== 'nil' ? String(parseMoneySafe(rec.tripAmount)) : '',
    haltingEnabled: halting.enabled,
    haltingDescription: halting.note,
    haltingAmount: halting.amount,
    commission: rec.commission && rec.commission !== 'nil' ? String(parseMoneySafe(rec.commission)) : '',
    mamulEnabled: mamul.enabled,
    mamulNote: mamul.note,
    mamulAmount: mamul.amount,
    advanceEnabled: advanceNum > 0,
    advanceAmount: advanceNum > 0 ? String(advanceNum) : '',
    totalOverride: '',
    totalManuallyEdited: false,
  };

  const calc = computeTripFormTotals(form).calculatedTotal;
  const savedTotal = cleanNil(rec.total);
  if (savedTotal !== '' && Math.abs(parseMoneySafe(savedTotal) - calc) > 0.01) {
    form.totalOverride = String(parseMoneySafe(savedTotal));
    form.totalManuallyEdited = true;
  }
  return form;
}
