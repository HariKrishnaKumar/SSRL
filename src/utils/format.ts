import {
  CompanySettings,
  DEFAULT_COMPANY_SETTINGS,
  InvoiceDraft,
  getTodayIso,
  isoToDisplay,
} from '../types/invoice';
import { isValidVehicleNumber, sanitizePhoneInput } from '../types/tripRecord';
import { getTakenInvoiceNumbers } from './storage';

/**
 * Generates automatic invoice number in format:
 *   ssrl + last 4 digits of vehicle number + date as DDMMYY
 * Example: KA 02 HT 3204 on 26/12/2026 -> ssrl3204261226
 * Appends -2, -3, ... if another invoice already used that exact number.
 */
export function generateInvoiceNumber(
  vehicleNumber: string,
  invoiceDateIso: string,
  excludeInstanceId?: string
): string {
  const digits = (vehicleNumber || '').replace(/\D/g, '');
  const last4 = digits.length >= 4 ? digits.slice(-4) : (digits || '0000').padStart(4, '0');

  let dd = '01';
  let mm = '01';
  let yy = '26';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((invoiceDateIso || '').trim());
  if (m) {
    dd = m[3];
    mm = m[2];
    yy = m[1].slice(-2);
  } else {
    const today = getTodayIso();
    dd = today.slice(8, 10);
    mm = today.slice(5, 7);
    yy = today.slice(2, 4);
  }

  const base = `SSRL${last4}${dd}${mm}${yy}`;
  const taken = getTakenInvoiceNumbers(excludeInstanceId);
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function formatIsoToDisplay(iso: string): string {
  return isoToDisplay(iso);
}

export function parseDisplayDateToIso(display: string): string | null {
  const trimmed = display.trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isValidDisplayDate(display: string): boolean {
  return parseDisplayDateToIso(display) !== null;
}

export function isValidIsoDate(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return false;
  return parseDisplayDateToIso(`${match[3]}/${match[2]}/${match[1]}`) !== null;
}

export function isTodayIso(iso: string): boolean {
  return iso === getTodayIso();
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return inrFormatter.format(safe);
}

export function parseNumericInput(raw: string): number {
  const cleaned = raw.replace(/[₹,\s%]/g, '').trim();
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function recalculateDraft(draft: InvoiceDraft): InvoiceDraft {
  let subtotal = 0;
  let totalTrips = 0;

  const vehicles = draft.vehicles.map((veh) => {
    const rows = veh.rows.map((row) => {
      const parsedTrips = parseNumericInput(row.tripsInput);
      const trips = Number.isFinite(parsedTrips) && parsedTrips > 0 ? parsedTrips : 0;
      const parsedRate = parseNumericInput(row.rateInput);
      const rate = Number.isFinite(parsedRate) && parsedRate >= 0 ? parsedRate : 0;
      const amount = round2(trips * rate);
      subtotal += amount;
      totalTrips += trips;
      return {
        ...row,
        trips,
        rate,
        amount,
      };
    });
    return { ...veh, rows };
  });

  const otherCharges = draft.otherCharges.map((ch) => {
    const parsed = parseNumericInput(ch.amountInput);
    const amount = Number.isFinite(parsed) && parsed >= 0 ? round2(parsed) : 0;
    return { ...ch, amount };
  });

  const otherChargesTotal = round2(otherCharges.reduce((acc, c) => acc + c.amount, 0));
  subtotal = round2(subtotal);

  const parsedTax = parseNumericInput(draft.gst.taxPercentInput);
  const taxPercent = Number.isFinite(parsedTax) && parsedTax >= 0 ? parsedTax : 0;
  const taxableBase = round2(subtotal + otherChargesTotal);
  const taxAmount = draft.addGst ? round2((taxableBase * taxPercent) / 100) : 0;
  const tripDerivedTotal = round2(taxableBase + taxAmount);

  // Agreed Total Hire: uses typed Total Hire Rs. when entered, otherwise falls back to trip subtotal + charges + GST
  const hasTypedHire = Boolean((draft.totalHireInput || '').trim());
  const parsedHire = parseNumericInput(draft.totalHireInput || '');
  const totalHire =
    hasTypedHire && Number.isFinite(parsedHire) && parsedHire >= 0
      ? round2(parsedHire)
      : tripDerivedTotal;

  // Halting is included only when toggle is ON
  const parsedHalting = parseNumericInput(draft.haltingAmountInput || '');
  const haltingAmount =
    draft.haltingEnabled && Number.isFinite(parsedHalting) && parsedHalting >= 0
      ? round2(parsedHalting)
      : 0;

  // Exact formula: Balance = Trip Amount + Halting - Advance
  const parsedAdvance = parseNumericInput(draft.advanceInput || '');
  const advance =
    draft.advanceEnabled && Number.isFinite(parsedAdvance) && parsedAdvance >= 0
      ? round2(parsedAdvance)
      : 0;
  const balance = round2(totalHire + haltingAmount - advance);

  const parsedCommission = parseNumericInput(draft.commissionInput || '');
  const commission =
    Number.isFinite(parsedCommission) && parsedCommission >= 0
      ? round2(parsedCommission)
      : 0;

  // Mamul reduces Total only when toggle is ON
  const parsedMamul = parseNumericInput(draft.mamulAmountInput || '');
  const mamulAmount =
    draft.mamulEnabled && Number.isFinite(parsedMamul) && parsedMamul >= 0
      ? round2(parsedMamul)
      : 0;

  const parsedOfficeAdv = parseNumericInput(draft.officeAdvanceInput || '');
  const officeAdvance =
    Number.isFinite(parsedOfficeAdv) && parsedOfficeAdv >= 0
      ? round2(parsedOfficeAdv)
      : 0;

  // Exact formula: Total = Balance - Commission - Mamul (editable via override)
  const calculatedTotal = round2(balance - commission - mamulAmount);
  const hasManualTotal = Boolean(
    draft.totalManuallyEdited && (draft.totalOverrideInput || '').trim() !== ''
  );
  const parsedOverride = parseNumericInput(draft.totalOverrideInput || '');
  const total =
    hasManualTotal && Number.isFinite(parsedOverride)
      ? round2(parsedOverride)
      : calculatedTotal;

  const primaryVehicle = vehicles[0]?.vehicleNumber || '';
  const invoiceNumber =
    draft.status === 'exported' && draft.invoiceNumber.trim()
      ? draft.invoiceNumber.trim().toUpperCase()
      : generateInvoiceNumber(primaryVehicle, draft.invoiceDate, draft.instanceId);

  return {
    ...draft,
    invoiceNumber,
    customerName: (draft.customerName || '').toUpperCase(),
    toLocation: (draft.toLocation || '').toUpperCase(),
    ownerName: (draft.ownerName || '').toUpperCase(),
    driverName: (draft.driverName || '').toUpperCase(),
    totalWeight: (draft.totalWeight || '').toUpperCase(),
    weightPerTon: (draft.weightPerTon || '').toUpperCase(),
    haltingDescription: (draft.haltingDescription || '').toUpperCase(),
    mamulNote: (draft.mamulNote || '').toUpperCase(),
    vehicles: vehicles.map((v) => ({
      ...v,
      vehicleNumber: (v.vehicleNumber || '').toUpperCase(),
      rows: v.rows.map((r) => ({ ...r, particulars: (r.particulars || '').toUpperCase() })),
    })),
    otherCharges: otherCharges.map((c) => ({ ...c, label: (c.label || '').toUpperCase() })),
    gst: {
      ...draft.gst,
      taxPercent,
    },
    totalTrips: round2(totalTrips),
    subtotal,
    otherChargesTotal,
    taxAmount,
    totalHire,
    advance,
    balance,
    commission,
    mamulAmount,
    haltingAmount,
    officeAdvance,
    total,
  };
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'confirm';
  field: string;
  message: string;
  vehicleId?: string;
  rowId?: string;
}

export function validateDraft(draft: InvoiceDraft): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isValidIsoDate(draft.invoiceDate)) {
    issues.push({
      id: 'inv-date-invalid',
      severity: 'error',
      field: 'invoiceDate',
      message: 'Invoice date must be a valid DD/MM/YYYY date.',
    });
  }

  if (!draft.customerName.trim()) {
    issues.push({
      id: 'cust-empty',
      severity: 'error',
      field: 'customerName',
      message: 'Customer name is required.',
    });
  }

  if (draft.vehicles.length === 0) {
    issues.push({
      id: 'no-vehicles',
      severity: 'error',
      field: 'vehicles',
      message: 'Add at least one vehicle group.',
    });
  }

  draft.vehicles.forEach((veh, vi) => {
    if (!veh.vehicleNumber.trim()) {
      issues.push({
        id: `veh-${veh.id}-empty`,
        severity: 'error',
        field: `vehicles[${vi}].vehicleNumber`,
        message: `Vehicle ${vi + 1} number is required.`,
        vehicleId: veh.id,
      });
    } else if (!isValidVehicleNumber(veh.vehicleNumber)) {
      issues.push({
        id: `veh-${veh.id}-format`,
        severity: 'error',
        field: `vehicles[${vi}].vehicleNumber`,
        message: 'Use format AA 00 AA 0000 (e.g. KA 02 HT 1230).',
        vehicleId: veh.id,
      });
    }

    if (veh.rows.length === 0) {
      issues.push({
        id: `veh-${veh.id}-norows`,
        severity: 'error',
        field: `vehicles[${vi}].rows`,
        message: `Add at least one trip row for vehicle ${veh.vehicleNumber || vi + 1}.`,
        vehicleId: veh.id,
      });
    }

    veh.rows.forEach((row, ri) => {
      if (!isValidDisplayDate(row.dateDisplay)) {
        issues.push({
          id: `row-${row.id}-date`,
          severity: 'error',
          field: `vehicles[${vi}].rows[${ri}].date`,
          message: `Row ${ri + 1}: Date must be DD/MM/YYYY.`,
          vehicleId: veh.id,
          rowId: row.id,
        });
      } else if (!row.dateConfirmed) {
        issues.push({
          id: `row-${row.id}-date-confirm`,
          severity: 'confirm',
          field: `vehicles[${vi}].rows[${ri}].date`,
          message: `Row ${ri + 1}: Please confirm the date.`,
          vehicleId: veh.id,
          rowId: row.id,
        });
      }

      if (!row.particulars.trim()) {
        issues.push({
          id: `row-${row.id}-part`,
          severity: 'warning',
          field: `vehicles[${vi}].rows[${ri}].particulars`,
          message: `Row ${ri + 1}: Particulars is empty.`,
          vehicleId: veh.id,
          rowId: row.id,
        });
      }

      const tripsNum = parseNumericInput(row.tripsInput);
      if (!Number.isFinite(tripsNum) || tripsNum <= 0) {
        issues.push({
          id: `row-${row.id}-trips`,
          severity: 'error',
          field: `vehicles[${vi}].rows[${ri}].trips`,
          message: `Row ${ri + 1}: Trips must be a positive number.`,
          vehicleId: veh.id,
          rowId: row.id,
        });
      }

      const rateNum = parseNumericInput(row.rateInput);
      if (!row.rateInput.trim()) {
        issues.push({
          id: `row-${row.id}-rate`,
          severity: 'error',
          field: `vehicles[${vi}].rows[${ri}].rate`,
          message: row.rawValues?.rate
            ? `Missing rate · Read as: ${row.rawValues.rate}`
            : `Row ${ri + 1}: Rate is required.`,
          vehicleId: veh.id,
          rowId: row.id,
        });
      } else if (!Number.isFinite(rateNum) || rateNum <= 0) {
        issues.push({
          id: `row-${row.id}-rate`,
          severity: 'error',
          field: `vehicles[${vi}].rows[${ri}].rate`,
          message: `Row ${ri + 1}: Rate must be a positive number.`,
          vehicleId: veh.id,
          rowId: row.id,
        });
      }
    });
  });

  const ownerPhone = sanitizePhoneInput(draft.ownerNumber || '');
  if (ownerPhone.length > 0 && ownerPhone.length !== 10) {
    issues.push({
      id: 'owner-phone-len',
      severity: 'error',
      field: 'ownerNumber',
      message: 'Owner number must be exactly 10 digits.',
    });
  }
  const driverPhone = sanitizePhoneInput(draft.driverNumber || '');
  if (driverPhone.length > 0 && driverPhone.length !== 10) {
    issues.push({
      id: 'driver-phone-len',
      severity: 'error',
      field: 'driverNumber',
      message: 'Driver number must be exactly 10 digits.',
    });
  }

  if (draft.addGst) {
    const taxNum = parseNumericInput(draft.gst.taxPercentInput);
    if (!Number.isFinite(taxNum) || taxNum < 0 || taxNum > 100) {
      issues.push({
        id: 'gst-tax-invalid',
        severity: 'error',
        field: 'gst.taxPercent',
        message: 'GST tax rate must be between 0% and 100%.',
      });
    }
  }

  if (draft.haltingEnabled) {
    const haltingRaw = (draft.haltingAmountInput || '').trim();
    const haltingNum = parseNumericInput(haltingRaw);
    if (!haltingRaw) {
      issues.push({
        id: 'halting-amount-empty',
        severity: 'error',
        field: 'haltingAmount',
        message: 'Halting amount is required when Halting is enabled.',
      });
    } else if (!Number.isFinite(haltingNum) || haltingNum < 0) {
      issues.push({
        id: 'halting-amount-invalid',
        severity: 'error',
        field: 'haltingAmount',
        message: 'Halting amount must be a valid number.',
      });
    }
  }

  return issues;
}

export function getExportFilename(draft: InvoiceDraft, ext: 'pdf' | 'png'): string {
  const num = (draft.invoiceNumber || 'INVOICE').trim().replace(/[^a-zA-Z0-9_-]+/g, '_');
  const cust = (draft.customerName || 'Customer').trim().replace(/[^a-zA-Z0-9_-]+/g, '_');
  return `${num}_${cust}.${ext}`;
}

export function formatInvoicePlainText(
  draft: InvoiceDraft,
  company: CompanySettings = DEFAULT_COMPANY_SETTINGS
): string {
  const lines: string[] = [];
  lines.push(`${company.companyName}`);
  lines.push(company.subtitle);
  lines.push(company.address);
  lines.push(company.serviceLine);
  lines.push(`Mobile: ${company.phone}`);
  lines.push('INVOICE FOR TRIP STATEMENT');
  lines.push('----------------------------------------');
  lines.push(`Invoice No: ${draft.invoiceNumber || '-'}`);
  lines.push(`Date: ${formatIsoToDisplay(draft.invoiceDate)}`);
  lines.push(`Vehicle / Lorry No.: ${(draft.vehicles[0]?.vehicleNumber || '-').toUpperCase()}`);
  lines.push(`From: BANGALORE | To: ${(draft.toLocation || '-').toUpperCase()}`);
  lines.push(`Party Name: ${(draft.customerName || '-').toUpperCase()}`);
  if (draft.ownerName || draft.ownerNumber) {
    lines.push(`Owner: ${(draft.ownerName || '-').toUpperCase()} (${draft.ownerNumber || '-'})`);
  }
  if (draft.driverName || draft.driverNumber) {
    lines.push(`Driver: ${(draft.driverName || '-').toUpperCase()} (${draft.driverNumber || '-'})`);
  }
  const wtPerTonPart = `Weight/ton: ${draft.weightPerTon?.trim() ? draft.weightPerTon.trim().toUpperCase() : 'nil'}`;
  lines.push(
    draft.totalWeightEnabled
      ? `Total weight: ${draft.totalWeight?.trim() ? draft.totalWeight.trim().toUpperCase() : 'nil'} | ${wtPerTonPart}`
      : wtPerTonPart
  );
  lines.push('');

  draft.vehicles.forEach((veh) => {
    lines.push(`Vehicle: ${veh.vehicleNumber || '-'}`);
    veh.rows.forEach((row, idx) => {
      const tripsPart = draft.showTripColumn ? ` | Trips: ${row.trips}` : '';
      lines.push(
        `  ${idx + 1}. ${row.dateDisplay} | ${row.particulars || '-'}${tripsPart} | Rate: ${formatINR(row.rate)} | Amount: ${formatINR(row.amount)}`
      );
    });
    const vehTotal = veh.rows.reduce((sum, r) => sum + r.amount, 0);
    lines.push(`  Vehicle subtotal: ${formatINR(vehTotal)}`);
    lines.push('');
  });

  lines.push(`Total Trips: ${draft.totalTrips}`);
  lines.push(`Subtotal: ${formatINR(draft.subtotal)}`);
  lines.push(`Total Hire: ${formatINR(draft.totalHire)}`);
  if (draft.haltingEnabled) {
    const hDesc = draft.haltingDescription?.trim();
    lines.push(hDesc ? `${hDesc}: + ${formatINR(draft.haltingAmount)}` : `Halting: + ${formatINR(draft.haltingAmount)}`);
  }
  if (draft.advanceEnabled) {
    lines.push(`Advance: - ${formatINR(draft.advance)}`);
  }
  lines.push(`Balance: ${formatINR(draft.balance)}`);
  lines.push(`Commission: - ${formatINR(draft.commission)}`);
  if (draft.mamulEnabled) {
    const label = draft.mamulNote?.trim() ? `Mamul (${draft.mamulNote.trim()})` : 'Mamul';
    lines.push(`${label}: - ${formatINR(draft.mamulAmount)}`);
  }
  lines.push(`Total: ${formatINR(draft.total)}`);
  if (draft.officeAdvance > 0) {
    lines.push(`Note — OFFICE ADVANCE: ${formatINR(draft.officeAdvance)}`);
  }
  lines.push('');
  lines.push('We are Specialist in : Vegetable Express');
  lines.push('Thanking                              For S.S.S.R.L.');
  lines.push(
    "N.B. Goods Carriers Owner's risk only. The Carriers and Suppliers are not responsible for any leakages, breakages and damages"
  );
  return lines.join('\n');
}
