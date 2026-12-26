import {
  CompanySettings,
  DEFAULT_COMPANY_SETTINGS,
  InvoiceDraft,
  ThemeMode,
} from '../types/invoice';

const DB_NAME = 'ssrl_invoice_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'drafts';
const DRAFT_KEY = 'current';
const LS_DRAFT_KEY = 'ssrl_invoice_draft';
const LS_THEME_KEY = 'ssrl_theme_mode';
const LS_COMPANY_KEY = 'ssrl_company_settings';
const LS_USED_INVOICE_NUMS_KEY = 'ssrl_used_invoice_numbers';

export interface UsedInvoiceRecord {
  number: string;
  instanceId: string;
}

export function loadCompanySettings(): CompanySettings {
  try {
    const raw = localStorage.getItem(LS_COMPANY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CompanySettings>;
      return {
        companyName: parsed.companyName?.trim() || DEFAULT_COMPANY_SETTINGS.companyName,
        subtitle: parsed.subtitle?.trim() || DEFAULT_COMPANY_SETTINGS.subtitle,
        address: parsed.address?.trim() || DEFAULT_COMPANY_SETTINGS.address,
        serviceLine: parsed.serviceLine?.trim() || DEFAULT_COMPANY_SETTINGS.serviceLine,
        phone: parsed.phone?.trim() || DEFAULT_COMPANY_SETTINGS.phone,
      };
    }
  } catch {
    // Ignore
  }
  return { ...DEFAULT_COMPANY_SETTINGS };
}

export function saveCompanySettings(settings: CompanySettings): void {
  try {
    localStorage.setItem(
      LS_COMPANY_KEY,
      JSON.stringify({
        companyName: settings.companyName.trim() || DEFAULT_COMPANY_SETTINGS.companyName,
        subtitle: settings.subtitle.trim() || DEFAULT_COMPANY_SETTINGS.subtitle,
        address: settings.address.trim() || DEFAULT_COMPANY_SETTINGS.address,
        serviceLine: settings.serviceLine.trim() || DEFAULT_COMPANY_SETTINGS.serviceLine,
        phone: settings.phone.trim() || DEFAULT_COMPANY_SETTINGS.phone,
      })
    );
  } catch {
    // Ignore
  }
}

export function loadUsedInvoiceRecords(): UsedInvoiceRecord[] {
  try {
    const raw = localStorage.getItem(LS_USED_INVOICE_NUMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as UsedInvoiceRecord[];
    }
  } catch {
    // Ignore
  }
  return [];
}

export function recordUsedInvoiceNumber(invoiceNumber: string, instanceId: string): void {
  const num = invoiceNumber.trim().toUpperCase();
  if (!num) return;
  try {
    const records = loadUsedInvoiceRecords();
    const exists = records.some(
      (r) => r.number.toUpperCase() === num && r.instanceId === instanceId
    );
    if (!exists) {
      records.push({ number: num, instanceId });
      localStorage.setItem(LS_USED_INVOICE_NUMS_KEY, JSON.stringify(records));
    }
  } catch {
    // Ignore
  }
}

export function getTakenInvoiceNumbers(excludeInstanceId?: string): Set<string> {
  const records = loadUsedInvoiceRecords();
  const taken = new Set<string>();
  for (const r of records) {
    if (!excludeInstanceId || r.instanceId !== excludeInstanceId) {
      taken.add(r.number.toUpperCase());
    }
  }
  return taken;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

export async function loadDraft(): Promise<InvoiceDraft | null> {
  try {
    const db = await openDb();
    const result = await new Promise<InvoiceDraft | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(DRAFT_KEY);
      req.onsuccess = () => resolve(req.result as InvoiceDraft | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result && typeof result === 'object') return result;
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InvoiceDraft;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveDraft(draft: InvoiceDraft): Promise<void> {
  const stamped: InvoiceDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };
  let savedToIdb = false;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stamped, DRAFT_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    savedToIdb = true;
  } catch {
    // Fallback to localStorage below
  }

  try {
    // Always mirror lightweight version (or full if IDB failed) to localStorage
    if (savedToIdb) {
      // Remove potentially huge image data URL only from localStorage mirror if quota is tight
      localStorage.setItem(LS_DRAFT_KEY, JSON.stringify({ ...stamped, sourceImageDataUrl: undefined, lastExportDataUrl: undefined }));
    } else {
      localStorage.setItem(LS_DRAFT_KEY, JSON.stringify(stamped));
    }
  } catch {
    // Ignore storage quota errors silently; IDB already persisted
  }
}

export async function clearDraftStorage(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(DRAFT_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Ignore IDB errors on clear
  }

  try {
    localStorage.removeItem(LS_DRAFT_KEY);
  } catch {
    // Ignore localStorage errors
  }
}

export function loadThemeMode(): ThemeMode {
  try {
    const val = localStorage.getItem(LS_THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore
  }
  return 'system';
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(LS_THEME_KEY, mode);
  } catch {
    // Ignore
  }
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyThemeToDom(mode: ThemeMode): 'light' | 'dark' {
  const resolved = resolveTheme(mode);
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0B1117' : '#0D9F8E');
  }
  return resolved;
}
