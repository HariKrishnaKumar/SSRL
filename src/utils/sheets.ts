import {
  PendingQueueItem,
  SheetTripRecord,
  TripRecordAction,
  TripRecordPayload,
  normalizeVehicleKey,
  parseMoneySafe,
} from '../types/tripRecord';
import { getFormResponseUrl, getSheetCsvUrl, getSsrlConfig } from './config';

const LS_CACHE_KEY = 'ssrl_trip_records_cache_v1';
const LS_CACHE_TIME_KEY = 'ssrl_trip_records_cache_time_v1';
const LS_QUEUE_KEY = 'ssrl_offline_queue_v1';

/**
 * RFC 4180 compliant CSV parser: supports quoted values, escaped "" quotes,
 * commas inside quotes, and newlines inside quotes.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function parseGoogleTimestampMs(raw: string): number {
  const s = (raw || '').trim();
  if (!s) return 0;

  // Try ISO or native parse first
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    const year = Number(dmy[3]);
    const hh = Number(dmy[4] || 0);
    const mm = Number(dmy[5] || 0);
    const ss = Number(dmy[6] || 0);

    // Heuristic: if p1 > 12 it is definitely DD/MM/YYYY; if p2 > 12 definitely MM/DD/YYYY; else prefer DD/MM/YYYY (India locale)
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    const dt = new Date(year, month - 1, day, hh, mm, ss);
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }

  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : 0;
}

const FIELD_KEYS = [
  'date',
  'vehicle',
  'party',
  'ownerName',
  'ownerNumber',
  'driverName',
  'driverNumber',
  'totalWeight',
  'totalWeightPerTon',
  'to',
  'tripAmount',
  'halting',
  'commission',
  'mamul',
  'advance',
  'total',
  'recordId',
  'action',
] as const;

type MappedFieldKey = (typeof FIELD_KEYS)[number];

function matchHeaderToField(header: string): MappedFieldKey | null {
  const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!h || h.includes('timestamp')) return null;
  if (h === 'date' || h === 'tripdate') return 'date';
  if (h.includes('vehicle') || h.includes('lorry')) return 'vehicle';
  if (h.includes('party')) return 'party';
  if (h.includes('ownername') || h === 'owner') return 'ownerName';
  if (h.includes('ownernumber') || h.includes('ownermobile') || h.includes('ownerphone')) return 'ownerNumber';
  if (h.includes('drivername') || h === 'driver') return 'driverName';
  if (h.includes('drivernumber') || h.includes('drivermobile') || h.includes('driverphone')) return 'driverNumber';
  if (h.includes('perton') || h.includes('weightperton')) return 'totalWeightPerTon';
  if (h.includes('totalweight') || h === 'weight') return 'totalWeight';
  if (h === 'to' || h === 'destination' || h === 'tolocation') return 'to';
  if (h.includes('tripamount') || h.includes('hire')) return 'tripAmount';
  if (h.includes('halting')) return 'halting';
  if (h.includes('commission')) return 'commission';
  if (h.includes('mamul')) return 'mamul';
  if (h.includes('advance')) return 'advance';
  if (h === 'total' || h === 'grandtotal' || h === 'totalrs') return 'total';
  if (h.includes('recordid') || h === 'record') return 'recordId';
  if (h.includes('action')) return 'action';
  return null;
}

export function mapCsvRowsToRecords(rows: string[][]): SheetTripRecord[] {
  if (rows.length < 2) return [];
  const header = rows[0];

  // Build header index map, skipping column 0 (Google's Timestamp)
  const colIndexMap: Partial<Record<MappedFieldKey, number>> = {};
  for (let c = 1; c < header.length; c++) {
    const key = matchHeaderToField(header[c] || '');
    if (key && colIndexMap[key] === undefined) {
      colIndexMap[key] = c;
    }
  }

  // Fallback to positional index (1..18) if a key wasn't matched by header text
  const usePositional = Object.keys(colIndexMap).length < 5;
  const getCol = (r: string[], key: MappedFieldKey, posIdx: number): string => {
    const idx = usePositional ? posIdx : colIndexMap[key] ?? posIdx;
    return (r[idx] ?? '').trim();
  };

  const out: SheetTripRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => c.trim() === '')) continue;

    const timestampRaw = (r[0] ?? '').trim();
    const recordId =
      getCol(r, 'recordId', 17) || `LEGACY-${i}-${timestampRaw.replace(/\D/g, '').slice(-6)}`;
    const rawAction = getCol(r, 'action', 18);
    const action: TripRecordAction =
      rawAction.toLowerCase() === 'correction' ? 'Correction' : 'New';

    const tripAmount = getCol(r, 'tripAmount', 11);
    const halting = getCol(r, 'halting', 12);
    const commission = getCol(r, 'commission', 13);
    const mamul = getCol(r, 'mamul', 14);
    const advance = getCol(r, 'advance', 15);
    const total = getCol(r, 'total', 16);

    const tripAmountNum = parseMoneySafe(tripAmount);
    const haltingNum = parseMoneySafe(halting);
    const commissionNum = parseMoneySafe(commission);
    const mamulNum = parseMoneySafe(mamul);
    const advanceNum = parseMoneySafe(advance);
    const balanceNum = Math.round((tripAmountNum + haltingNum - advanceNum) * 100) / 100;
    const totalNum =
      total && total.toLowerCase() !== 'nil'
        ? parseMoneySafe(total)
        : Math.round((balanceNum - commissionNum - mamulNum) * 100) / 100;

    out.push({
      timestampRaw,
      timestampMs: parseGoogleTimestampMs(timestampRaw),
      rowIndex: i,
      date: getCol(r, 'date', 1),
      vehicle: getCol(r, 'vehicle', 2),
      party: getCol(r, 'party', 3),
      ownerName: getCol(r, 'ownerName', 4) || 'nil',
      ownerNumber: getCol(r, 'ownerNumber', 5) || 'nil',
      driverName: getCol(r, 'driverName', 6) || 'nil',
      driverNumber: getCol(r, 'driverNumber', 7) || 'nil',
      totalWeight: getCol(r, 'totalWeight', 8) || 'nil',
      totalWeightPerTon: getCol(r, 'totalWeightPerTon', 9) || 'nil',
      to: getCol(r, 'to', 10) || 'nil',
      tripAmount,
      halting: halting || 'nil',
      commission,
      mamul: mamul || 'nil',
      advance: advance || 'nil',
      total: total || String(totalNum),
      recordId,
      action,
      tripAmountNum,
      haltingNum,
      commissionNum,
      mamulNum,
      advanceNum,
      balanceNum,
      totalNum,
    });
  }

  return out;
}

/** Deduplicate to latest row per Record ID (newest timestamp wins; rowIndex tie-breaker). */
export function getLatestRecords(allRows: SheetTripRecord[]): SheetTripRecord[] {
  const map = new Map<string, SheetTripRecord>();
  for (const r of allRows) {
    const prev = map.get(r.recordId);
    if (!prev) {
      map.set(r.recordId, r);
      continue;
    }
    if (
      r.timestampMs > prev.timestampMs ||
      (r.timestampMs === prev.timestampMs && r.rowIndex >= prev.rowIndex)
    ) {
      map.set(r.recordId, r);
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
    return b.rowIndex - a.rowIndex;
  });
}

export function loadCachedSheetRows(): { rows: SheetTripRecord[]; updatedAt: string | null } {
  try {
    const raw = localStorage.getItem(LS_CACHE_KEY);
    const updatedAt = localStorage.getItem(LS_CACHE_TIME_KEY);
    if (!raw) return { rows: [], updatedAt: null };
    const parsed = JSON.parse(raw) as SheetTripRecord[];
    return { rows: Array.isArray(parsed) ? parsed : [], updatedAt };
  } catch {
    return { rows: [], updatedAt: null };
  }
}

export function saveCachedSheetRows(rows: SheetTripRecord[]): string {
  const now = new Date().toISOString();
  try {
    localStorage.setItem(LS_CACHE_KEY, JSON.stringify(rows));
    localStorage.setItem(LS_CACHE_TIME_KEY, now);
  } catch {
    // Ignore storage quota issues
  }
  return now;
}

export async function fetchSheetRows(cacheBust = true): Promise<SheetTripRecord[]> {
  const url = getSheetCsvUrl(cacheBust);
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Could not read sheet (HTTP ${res.status}).`);
  }
  const csvText = await res.text();
  // Detect HTML login/error page returned instead of CSV
  if (csvText.trim().startsWith('<!DOCTYPE') || csvText.trim().startsWith('<html')) {
    throw new Error('Sheet returned HTML instead of CSV. Make sure it is shared as "Anyone with the link can view".');
  }
  const parsed = parseCsv(csvText);
  const records = mapCsvRowsToRecords(parsed);
  saveCachedSheetRows(records);
  return records;
}

/** Vehicle summary for Add Trip Record screen (ignores spaces & case) */
export function computeVehicleSummary(
  latestRecords: SheetTripRecord[],
  vehicleInput: string
): { count: number; totalSum: number; lastDate: string } | null {
  const key = normalizeVehicleKey(vehicleInput);
  if (!key) return null;
  const matches = latestRecords.filter((r) => normalizeVehicleKey(r.vehicle) === key);
  if (matches.length === 0) return { count: 0, totalSum: 0, lastDate: '-' };

  const totalSum = Math.round(matches.reduce((acc, r) => acc + r.totalNum, 0) * 100) / 100;
  // Pick latest trip date by DD/MM/YYYY (fallback timestamp)
  let best = matches[0];
  let bestDateMs = 0;
  for (const m of matches) {
    const dm = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(m.date.trim());
    const dMs = dm
      ? new Date(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1])).getTime()
      : m.timestampMs;
    if (dMs > bestDateMs || (dMs === bestDateMs && m.rowIndex > best.rowIndex)) {
      bestDateMs = dMs;
      best = m;
    }
  }
  return { count: matches.length, totalSum, lastDate: best.date || '-' };
}

/* ── Offline Queue ─────────────────────────────────────────────────────── */

export function loadOfflineQueue(): PendingQueueItem[] {
  try {
    const raw = localStorage.getItem(LS_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingQueueItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: PendingQueueItem[]): void {
  try {
    localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export function enqueuePendingRecord(
  payload: TripRecordPayload,
  lastError: string,
  status: 'pending' | 'failed' = 'failed'
): PendingQueueItem[] {
  const current = loadOfflineQueue();
  // Deduplicate by exact recordId + action
  const targetId = payload.recordId.trim();
  const filtered = current.filter(
    (item) =>
      !(item.payload.recordId.trim() === targetId && item.payload.action === payload.action)
  );
  const existing = current.find(
    (item) => item.payload.recordId.trim() === targetId && item.payload.action === payload.action
  );
  const next: PendingQueueItem[] = [
    ...filtered,
    {
      queueId: existing?.queueId || `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      payload: { ...payload, recordId: targetId },
      createdAt: existing?.createdAt || new Date().toISOString(),
      attempts: (existing?.attempts || 0) + 1,
      lastError,
      status,
    },
  ];
  saveOfflineQueue(next);
  return next;
}

export function removePendingByRecord(
  recordId: string,
  action?: TripRecordAction
): PendingQueueItem[] {
  const targetId = recordId.trim();
  const current = loadOfflineQueue();
  const next = current.filter(
    (item) =>
      !(item.payload.recordId.trim() === targetId && (!action || item.payload.action === action))
  );
  saveOfflineQueue(next);
  return next;
}

export function removePendingByQueueId(queueId: string): PendingQueueItem[] {
  const current = loadOfflineQueue();
  const next = current.filter((item) => item.queueId !== queueId);
  saveOfflineQueue(next);
  return next;
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/** On first load, mark any pending record older than 24 hours as Failed so it does not retry forever. */
export function expireOldQueueItems(): PendingQueueItem[] {
  const current = loadOfflineQueue();
  let changed = false;
  const now = Date.now();
  const next = current.map((item) => {
    const createdMs = Date.parse(item.createdAt || '');
    const isPending = (item.status || 'pending') === 'pending';
    if (isPending && Number.isFinite(createdMs) && now - createdMs > TWENTY_FOUR_HOURS_MS) {
      changed = true;
      return {
        ...item,
        status: 'failed' as const,
        lastError: item.lastError || 'Expired after 24 hours without confirmation.',
      };
    }
    return item;
  });
  if (changed) saveOfflineQueue(next);
  return next;
}

/* ── Google Form Submit + 20s Sheet Confirmation Polling ──────────────── */

function buildFormBody(payload: TripRecordPayload): URLSearchParams {
  const { ENTRY_IDS } = getSsrlConfig();
  const params = new URLSearchParams();
  params.append(ENTRY_IDS.date, payload.date);
  params.append(ENTRY_IDS.vehicle, payload.vehicle);
  params.append(ENTRY_IDS.party, payload.party);
  params.append(ENTRY_IDS.ownerName, payload.ownerName);
  params.append(ENTRY_IDS.ownerNumber, payload.ownerNumber);
  params.append(ENTRY_IDS.driverName, payload.driverName);
  params.append(ENTRY_IDS.driverNumber, payload.driverNumber);
  params.append(ENTRY_IDS.totalWeight, payload.totalWeight);
  params.append(ENTRY_IDS.totalWeightPerTon, payload.totalWeightPerTon);
  params.append(ENTRY_IDS.to, payload.to);
  params.append(ENTRY_IDS.tripAmount, payload.tripAmount);
  params.append(ENTRY_IDS.halting, payload.halting);
  params.append(ENTRY_IDS.commission, payload.commission);
  params.append(ENTRY_IDS.mamul, payload.mamul);
  params.append(ENTRY_IDS.advance, payload.advance);
  params.append(ENTRY_IDS.total, payload.total);
  params.append(ENTRY_IDS.recordId, payload.recordId);
  params.append(ENTRY_IDS.action, payload.action);
  return params;
}

export interface SubmitResult {
  status: 'synced' | 'failed';
  reason?: string;
  rows?: SheetTripRecord[];
  recordId: string;
}

export interface SubmitOptions {
  /** Skip adding/removing from offline queue (used by Test sync diagnostics) */
  skipQueue?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function submitAndVerifyTripRecord(
  payload: TripRecordPayload,
  onStatus?: (msg: string) => void,
  options: SubmitOptions = {}
): Promise<SubmitResult> {
  const targetId = payload.recordId.trim();
  const normalizedPayload: TripRecordPayload = { ...payload, recordId: targetId };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const reason = 'Offline — saved to queue and will retry when online.';
    if (!options.skipQueue) {
      enqueuePendingRecord(normalizedPayload, reason, 'pending');
    }
    return { status: 'failed', reason, recordId: targetId };
  }

  // Snapshot how many rows already match this exact Record ID (case-sensitive, trimmed)
  let priorCount = 0;
  try {
    const before = await fetchSheetRows(true);
    priorCount = before.filter((r) => (r.recordId || '').trim() === targetId).length;
  } catch {
    // Proceed even if initial snapshot failed; confirmation read will surface "Could not read sheet" if reads keep failing
  }

  onStatus?.('Sending to Google Form...');
  try {
    const body = buildFormBody(normalizedPayload);
    await fetch(getFormResponseUrl(), {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: body.toString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network request failed.';
    const reason = `Submit failed: ${msg}`;
    if (!options.skipQueue) {
      enqueuePendingRecord(normalizedPayload, reason, 'failed');
    }
    return { status: 'failed', reason, recordId: targetId };
  }

  // Poll the sheet every 3 seconds for up to 30 seconds until exact Record ID appears
  const deadline = Date.now() + 30000;
  let lastReadError = '';
  let lastReadFailed = false;
  let attempt = 0;

  while (Date.now() < deadline) {
    attempt += 1;
    onStatus?.(`Confirming row in sheet (attempt ${attempt})...`);
    await sleep(3000);
    try {
      const rows = await fetchSheetRows(true);
      lastReadFailed = false;
      lastReadError = '';
      const matches = rows.filter((r) => (r.recordId || '').trim() === targetId);
      const confirmed =
        normalizedPayload.action === 'Correction'
          ? matches.length > priorCount
          : matches.length > 0;

      if (confirmed) {
        if (!options.skipQueue) {
          removePendingByRecord(targetId, normalizedPayload.action);
        }
        return { status: 'synced', rows, recordId: targetId };
      }
    } catch (err) {
      lastReadFailed = true;
      lastReadError = err instanceof Error ? err.message : 'Network or CORS error.';
      onStatus?.('Could not read sheet, retrying...');
    }
  }

  const reason = lastReadFailed
    ? `Could not read sheet (${lastReadError})`
    : 'Row did not appear in Form Responses 1 within 30 seconds.';
  if (!options.skipQueue) {
    enqueuePendingRecord(normalizedPayload, reason, 'failed');
  }
  return { status: 'failed', reason, recordId: targetId };
}
