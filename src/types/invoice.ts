export type InvoiceStatus = 'draft' | 'verified' | 'exported';
export type DraftSource = 'manual' | 'upload' | 'ai';
export type ThemeMode = 'light' | 'dark' | 'system';

export type ScreenId =
  | '01_home'
  | '02_manual_entry'
  | '03_upload_handwritten_invoice'
  | '04_ai_prompt_handoff'
  | '05_paste_ai_result'
  | '06_verify_edit'
  | '07_invoice_preview'
  | '08_export_share'
  | '11_bulk_entry'
  | '12_records'
  | '13_commission_invoice'
  | '14_record_invoice';

export interface TripRowRawValues {
  date?: string;
  particulars?: string;
  trips?: string;
  rate?: string;
  amount?: string;
  vehicleNumber?: string;
}

export interface TripRow {
  id: string;
  /** Stored internally as ISO YYYY-MM-DD (or raw string if invalid while editing) */
  date: string;
  /** User-facing display text while editing (DD/MM/YYYY) */
  dateDisplay: string;
  /** Whether a partial/AI date has been confirmed */
  dateConfirmed: boolean;
  particulars: string;
  /** Quantity / trips count */
  trips: number;
  tripsInput: string;
  rate: number;
  rateInput: string;
  /** Auto-calculated: trips * rate */
  amount: number;
  rawText?: string;
  rawValues?: TripRowRawValues;
}

export interface VehicleGroup {
  id: string;
  vehicleNumber: string;
  rawVehicleNumber?: string;
  rows: TripRow[];
}

export interface OtherCharge {
  id: string;
  label: string;
  amount: number;
  amountInput: string;
}

export interface GstDetails {
  supplierGstin: string;
  customerGstin: string;
  sacHsn: string;
  taxPercent: number;
  taxPercentInput: string;
}

export interface AiOriginalSnapshot {
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  vehicles: Record<
    string,
    {
      vehicleNumber: string;
      rows: Record<
        string,
        {
          dateDisplay: string;
          particulars: string;
          tripsInput: string;
          rateInput: string;
        }
      >;
    }
  >;
}

export interface CompanySettings {
  companyName: string;
  subtitle: string;
  address: string;
  serviceLine: string;
  phone: string;
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'SRI SHIVASHAKTHI ROADLINES',
  subtitle: 'TRANSPORT CONTRACTORS & COMMISSION AGENTS',
  address: 'Site No. B/5, 1st Floor, D.D.U.T.T.L., Industrial Suburb, Yeshwanthpur, BANGALORE - 560 022.',
  serviceLine: 'Regular Service: Vellore, Ranipet, Arani, Kanchipuram, Chennai & Pondi.',
  phone: '9448464829',
};

export const FIXED_FROM_LOCATION = 'BANGALORE';

export interface InvoiceDraft {
  id: string;
  /** Unique ID per invoice session so duplicate invoice-number suffixes only apply across distinct invoices */
  instanceId?: string;
  /** Origin/workflow source of this draft: manual entry, uploaded image, or pasted AI result */
  source: DraftSource;
  /** Tracks whether an AI-parsed draft originated from an upload or manual flow */
  sourceOrigin?: 'manual' | 'upload';
  invoiceNumber: string;
  /** Stored internally as ISO YYYY-MM-DD */
  invoiceDate: string;
  /** Trip details */
  toLocation?: string;
  customerName: string; // Party Name
  /** Owner and driver details */
  ownerName?: string;
  ownerNumber?: string;
  driverName?: string;
  driverNumber?: string;
  totalWeightEnabled?: boolean;
  totalWeight?: string;
  weightPerTon?: string;
  /** Amounts & deductions */
  totalHireInput?: string;
  totalHire: number;
  advanceEnabled?: boolean;
  advanceInput?: string;
  advance: number;
  balance: number;
  commissionInput?: string;
  commission: number;
  mamulEnabled?: boolean;
  mamulNote?: string;
  mamulAmountInput?: string;
  mamulAmount: number;
  haltingEnabled?: boolean;
  haltingDescription?: string;
  haltingAmountInput?: string;
  haltingAmount: number;
  officeAdvanceInput?: string;
  officeAdvance: number;
  totalOverrideInput?: string;
  totalManuallyEdited?: boolean;
  /** Optional aliases mapped from flat AI schemas if provided */
  consignor?: string;
  consignee?: string;
  origin?: string;
  destination?: string;
  showTripColumn: boolean;
  addGst: boolean;
  gst: GstDetails;
  vehicles: VehicleGroup[];
  otherCharges: OtherCharge[];
  totalTrips: number;
  subtotal: number;
  otherChargesTotal: number;
  taxAmount: number;
  total: number;
  status: InvoiceStatus;
  createdAt: string;
  updatedAt: string;
  /** Raw AI metadata for Verify & Edit screen */
  sourceImageDataUrl?: string;
  sourceImageName?: string;
  sourceImageType?: string;
  aiRawPaste?: string;
  aiOriginal?: AiOriginalSnapshot;
  aiRawHeader?: {
    invoiceNumber?: string;
    customerName?: string;
  };
  aiWarningCount?: number;
  hasAiExtraction?: boolean;
  /** Export screen generated artifact metadata */
  lastExportFormat?: 'pdf' | 'png';
  lastExportFilename?: string;
  lastExportSizeLabel?: string;
  lastExportDataUrl?: string;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoToDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function createEmptyRow(dateIso = getTodayIso()): TripRow {
  return {
    id: uid('row'),
    date: dateIso,
    dateDisplay: isoToDisplay(dateIso),
    dateConfirmed: true,
    particulars: '',
    trips: 1,
    tripsInput: '1',
    rate: 0,
    rateInput: '',
    amount: 0,
  };
}

export function createEmptyVehicle(dateIso = getTodayIso()): VehicleGroup {
  return {
    id: uid('veh'),
    vehicleNumber: '',
    rows: [createEmptyRow(dateIso)],
  };
}

export function createEmptyDraft(source: DraftSource = 'manual'): InvoiceDraft {
  const today = getTodayIso();
  const nowIso = new Date().toISOString();
  const dd = today.slice(8, 10);
  const mm = today.slice(5, 7);
  const yy = today.slice(2, 4);
  return {
    id: 'current',
    instanceId: uid('inv'),
    source,
    sourceOrigin: source === 'upload' ? 'upload' : 'manual',
    invoiceNumber: `SSRL0000${dd}${mm}${yy}`,
    invoiceDate: today,
    toLocation: '',
    customerName: '',
    ownerName: '',
    ownerNumber: '',
    driverName: '',
    driverNumber: '',
    totalWeightEnabled: false,
    totalWeight: '',
    weightPerTon: '',
    totalHireInput: '',
    totalHire: 0,
    advanceEnabled: false,
    advanceInput: '',
    advance: 0,
    balance: 0,
    commissionInput: '',
    commission: 0,
    mamulEnabled: false,
    mamulNote: '',
    mamulAmountInput: '',
    mamulAmount: 0,
    haltingEnabled: false,
    haltingDescription: '',
    haltingAmountInput: '',
    haltingAmount: 0,
    officeAdvanceInput: '',
    officeAdvance: 0,
    totalOverrideInput: '',
    totalManuallyEdited: false,
    showTripColumn: false,
    addGst: false,
    gst: {
      supplierGstin: '',
      customerGstin: '',
      sacHsn: '996511',
      taxPercent: 12,
      taxPercentInput: '12',
    },
    vehicles: [createEmptyVehicle(today)],
    otherCharges: [],
    totalTrips: 0,
    subtotal: 0,
    otherChargesTotal: 0,
    taxAmount: 0,
    total: 0,
    status: 'draft',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function hasDraftContent(draft: InvoiceDraft | null): boolean {
  if (!draft) return false;
  if (
    draft.customerName.trim() ||
    (draft.toLocation || '').trim() ||
    (draft.ownerName || '').trim() ||
    (draft.driverName || '').trim() ||
    (draft.totalHireInput || '').trim()
  )
    return true;
  if (draft.sourceImageDataUrl) return true;
  if (draft.otherCharges.some((c) => c.label.trim() || c.amount > 0)) return true;
  return draft.vehicles.some(
    (v) =>
      v.vehicleNumber.trim() ||
      v.rows.some((r) => r.particulars.trim() || r.rate > 0 || r.rateInput.trim())
  );
}
