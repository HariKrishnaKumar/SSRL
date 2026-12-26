import {
  AiOriginalSnapshot,
  InvoiceDraft,
  TripRow,
  VehicleGroup,
  getTodayIso,
  isoToDisplay,
  uid,
} from '../types/invoice';
import { parseDisplayDateToIso, parseNumericInput, recalculateDraft } from './format';

export const AI_EXTRACTION_PROMPT = `Extract all transport trip entries from this handwritten invoice image as strict JSON.
Return keys: invoiceNumber, customerName, vehicles[{ vehicleNumber, rows[{ date, particulars, trips, rate, amount, rawText }] }].
Format all dates as DD/MM/YYYY and numeric amounts without currency symbols.`;

export interface AiParseSuccess {
  ok: true;
  draft: InvoiceDraft;
  rowCount: number;
  warningCount: number;
}

export interface AiParseFailure {
  ok: false;
  errorPath: string;
  errorMessage: string;
}

export type AiParseResult = AiParseSuccess | AiParseFailure;

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function normalizeDate(
  rawDate: string,
  fallbackIso: string
): { iso: string; display: string; confirmed: boolean; warned: boolean } {
  const cleaned = rawDate.trim();
  if (!cleaned) {
    return { iso: fallbackIso, display: isoToDisplay(fallbackIso), confirmed: false, warned: true };
  }
  // Full DD/MM/YYYY
  const fullIso = parseDisplayDateToIso(cleaned);
  if (fullIso) {
    return { iso: fullIso, display: cleaned, confirmed: true, warned: false };
  }
  // Full ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    const disp = isoToDisplay(cleaned);
    if (parseDisplayDateToIso(disp)) {
      return { iso: cleaned, display: disp, confirmed: true, warned: false };
    }
  }
  // Partial DD/MM -> fill current year, mark unconfirmed
  const partialMatch = /^(\d{1,2})\/(\d{1,2})$/.exec(cleaned);
  if (partialMatch) {
    const year = new Date().getFullYear();
    const dd = partialMatch[1].padStart(2, '0');
    const mm = partialMatch[2].padStart(2, '0');
    const candidate = `${dd}/${mm}/${year}`;
    const candidateIso = parseDisplayDateToIso(candidate);
    if (candidateIso) {
      return { iso: candidateIso, display: candidate, confirmed: false, warned: true };
    }
  }
  return { iso: fallbackIso, display: cleaned, confirmed: false, warned: true };
}

export function parseAiResult(rawPaste: string, existingDraft: InvoiceDraft): AiParseResult {
  const trimmed = rawPaste.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorPath: 'input',
      errorMessage: 'Paste the JSON response returned by your AI app before validating.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonText(trimmed));
  } catch (err) {
    return {
      ok: false,
      errorPath: 'JSON syntax',
      errorMessage: `Could not parse JSON: ${err instanceof Error ? err.message : 'Invalid syntax'}.`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errorPath: 'root',
      errorMessage: 'Expected a JSON object with invoiceNumber, customerName, and vehicles or rows.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const today = getTodayIso();
  const invoiceNumber = asString(obj.invoiceNumber ?? obj.invoice_number ?? obj.billNumber);
  const customerName = asString(
    obj.customerName ?? obj.customer_name ?? obj.customer ?? obj.consignee ?? obj.consignor
  );

  let invoiceDate = existingDraft.invoiceDate || today;
  const rawInvoiceDate = asString(obj.invoiceDate ?? obj.invoice_date ?? obj.date);
  let warningCount = 0;

  if (rawInvoiceDate) {
    const nd = normalizeDate(rawInvoiceDate, today);
    invoiceDate = nd.iso;
    if (nd.warned) warningCount += 1;
  }

  // Build normalized vehicle entries from either Stitch schema (`vehicles[].rows[]`)
  // or flat schema (`rows[]` / `items[]`)
  interface RawVehicle {
    vehicleNumber: string;
    rows: Record<string, unknown>[];
    sourcePrefix: string;
  }

  const rawVehicles: RawVehicle[] = [];

  if (Array.isArray(obj.vehicles) && obj.vehicles.length > 0) {
    obj.vehicles.forEach((v, vi) => {
      if (!v || typeof v !== 'object') return;
      const vo = v as Record<string, unknown>;
      const vRows = Array.isArray(vo.rows) ? vo.rows : Array.isArray(vo.items) ? vo.items : [];
      rawVehicles.push({
        vehicleNumber: asString(vo.vehicleNumber ?? vo.vehicle_number ?? vo.vehicle),
        rows: vRows.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object')),
        sourcePrefix: `vehicles[${vi}].rows`,
      });
    });
  } else if (Array.isArray(obj.rows) || Array.isArray(obj.items)) {
    const list = (Array.isArray(obj.rows) ? obj.rows : obj.items) as unknown[];
    const fallbackVeh = asString(obj.vehicleNumber ?? obj.vehicle_number ?? obj.vehicle);
    const byVehicle = new Map<string, { rows: Record<string, unknown>[]; idx: number }>();

    list.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const ro = item as Record<string, unknown>;
      const vehKey = asString(ro.vehicleNumber ?? ro.vehicle_number ?? ro.vehicle) || fallbackVeh;
      if (!byVehicle.has(vehKey)) {
        byVehicle.set(vehKey, { rows: [], idx });
      }
      byVehicle.get(vehKey)!.rows.push(ro);
    });

    const prefix = Array.isArray(obj.rows) ? 'rows' : 'items';
    byVehicle.forEach((entry, vNum) => {
      rawVehicles.push({
        vehicleNumber: vNum,
        rows: entry.rows,
        sourcePrefix: prefix,
      });
    });
  }

  const totalRawRows = rawVehicles.reduce((sum, v) => sum + v.rows.length, 0);
  if (totalRawRows === 0) {
    return {
      ok: false,
      errorPath: 'vehicles / rows',
      errorMessage: 'No trip rows found. Expected vehicles[{ vehicleNumber, rows[...] }] or rows[...].',
    };
  }

  const vehicles: VehicleGroup[] = [];
  const originalVehicles: AiOriginalSnapshot['vehicles'] = {};
  let rowCount = 0;

  for (const rv of rawVehicles) {
    const vehId = uid('veh');
    const rows: TripRow[] = [];
    const origRows: AiOriginalSnapshot['vehicles'][string]['rows'] = {};

    for (let ri = 0; ri < rv.rows.length; ri++) {
      const r = rv.rows[ri];
      const path = `${rv.sourcePrefix}[${ri}]`;

      const rawRateVal = r.rate;
      const rawRateStr = asString(rawRateVal);
      if (rawRateVal !== undefined && rawRateVal !== null && rawRateStr !== '') {
        const parsedRate = parseNumericInput(rawRateStr);
        if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
          return {
            ok: false,
            errorPath: `${path}.rate`,
            errorMessage: `Rate must be a positive number at ${path}.rate.`,
          };
        }
      }

      const rawTripsStr = asString(r.trips ?? r.quantity ?? r.qty) || '1';
      const parsedTrips = parseNumericInput(rawTripsStr);
      if (!Number.isFinite(parsedTrips) || parsedTrips <= 0) {
        return {
          ok: false,
          errorPath: `${path}.trips`,
          errorMessage: `Trips / quantity must be a positive number at ${path}.trips.`,
        };
      }

      const rawDateStr = asString(r.date);
      const normDate = normalizeDate(rawDateStr, today);
      if (normDate.warned) warningCount += 1;

      const origin = asString(r.origin ?? obj.origin);
      const destination = asString(r.destination ?? obj.destination);
      const particulars =
        asString(r.particulars ?? r.description) ||
        (origin && destination ? `${origin} to ${destination}` : '');
      if (!particulars) warningCount += 1;

      if (!rawRateStr) warningCount += 1;

      const rowId = uid('row');
      const rateNum = rawRateStr ? parseNumericInput(rawRateStr) : 0;
      const tripsNum = parsedTrips;

      rows.push({
        id: rowId,
        date: normDate.iso,
        dateDisplay: normDate.display,
        dateConfirmed: normDate.confirmed,
        particulars,
        trips: tripsNum,
        tripsInput: String(tripsNum),
        rate: rateNum,
        rateInput: rawRateStr ? String(rateNum) : '',
        amount: 0,
        rawText: asString(r.rawText ?? r.raw_text) || undefined,
        rawValues: {
          date: rawDateStr || undefined,
          particulars: asString(r.particulars ?? r.description) || undefined,
          trips: asString(r.trips ?? r.quantity ?? r.qty) || undefined,
          rate: rawRateStr || 'illegible',
          amount: asString(r.amount) || undefined,
          vehicleNumber: rv.vehicleNumber || undefined,
        },
      });

      origRows[rowId] = {
        dateDisplay: normDate.display,
        particulars,
        tripsInput: String(tripsNum),
        rateInput: rawRateStr ? String(rateNum) : '',
      };

      rowCount += 1;
    }

    vehicles.push({
      id: vehId,
      vehicleNumber: rv.vehicleNumber,
      rawVehicleNumber: rv.vehicleNumber || undefined,
      rows,
    });

    originalVehicles[vehId] = {
      vehicleNumber: rv.vehicleNumber,
      rows: origRows,
    };
  }

  const nextDraft = recalculateDraft({
    ...existingDraft,
    invoiceNumber: invoiceNumber || existingDraft.invoiceNumber,
    invoiceDate,
    customerName: customerName || existingDraft.customerName,
    consignor: asString(obj.consignor) || undefined,
    consignee: asString(obj.consignee) || undefined,
    origin: asString(obj.origin) || undefined,
    destination: asString(obj.destination) || undefined,
    vehicles,
    aiRawPaste: rawPaste,
    aiRawHeader: {
      invoiceNumber: invoiceNumber || undefined,
      customerName: customerName || undefined,
    },
    aiOriginal: {
      invoiceNumber: invoiceNumber || existingDraft.invoiceNumber,
      invoiceDate,
      customerName: customerName || existingDraft.customerName,
      vehicles: originalVehicles,
    },
    aiWarningCount: warningCount,
    hasAiExtraction: true,
    status: 'draft',
    updatedAt: new Date().toISOString(),
  });

  return {
    ok: true,
    draft: nextDraft,
    rowCount,
    warningCount,
  };
}
