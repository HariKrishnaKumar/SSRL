import { normalizeId } from './normalize';

export interface ConfigDiagSnapshot {
  timestamp: string;
  configExists: boolean;
  deleteScriptUrl: string;
  urlStartsOk: boolean;
  urlEndsOk: boolean;
  deleteSecretSet: boolean;
  deleteSecretLength: number;
  responsesTab: string;
  sheetId: string;
}

export interface RecordIdDiagSnapshot {
  timestamp: string;
  rawRecordId: string;
  normalizedRecordId: string;
  length: number;
  unusualCharCodes: Array<{ index: number; char: string; code: number }>;
  source: 'sheet row' | 'local pending queue';
}

export interface RequestDiagSnapshot {
  timestamp: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  bodyKeys: string[];
  responseStatus: number | null;
  responseType: string | null;
  responseBody: string;
  errorName: string | null;
  errorMessage: string | null;
  errorStack: string | null;
  mappedMessage: string | null;
}

export interface ConnectivityProbeResult {
  method: 'GET' | 'POST (empty body)';
  ok: boolean;
  status: number | null;
  type: string | null;
  body: string;
  errorName: string | null;
  errorMessage: string | null;
}

export interface DeleteDiagnosticsState {
  config: ConfigDiagSnapshot | null;
  lastRecordId: RecordIdDiagSnapshot | null;
  lastRequest: RequestDiagSnapshot | null;
  connectivity: {
    timestamp: string;
    get: ConnectivityProbeResult;
    post: ConnectivityProbeResult;
  } | null;
}

type Listener = (state: DeleteDiagnosticsState) => void;

const state: DeleteDiagnosticsState = {
  config: null,
  lastRecordId: null,
  lastRequest: null,
  connectivity: null,
};

const listeners = new Set<Listener>();

function emit(): void {
  const snapshot: DeleteDiagnosticsState = { ...state };
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeDeleteDiagnostics(listener: Listener): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => {
    listeners.delete(listener);
  };
}

export function getDeleteDiagnosticsState(): DeleteDiagnosticsState {
  return { ...state };
}

export function sanitizeUrl(raw: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    u.searchParams.delete('secret');
    return u.toString();
  } catch {
    return raw.replace(/([?&]secret=)[^&]*/gi, '$1[REDACTED]');
  }
}

export function runConfigDiagnostic(trigger: 'app_start' | 'delete_click' | 'manual' = 'manual'): ConfigDiagSnapshot {
  const winCfg = (window as unknown as { SSRL_CONFIG?: Record<string, unknown> }).SSRL_CONFIG;
  const configExists = Boolean(winCfg && typeof winCfg === 'object');
  const url = typeof winCfg?.DELETE_SCRIPT_URL === 'string' ? winCfg.DELETE_SCRIPT_URL.trim() : '';
  const secret = typeof winCfg?.DELETE_SECRET === 'string' ? winCfg.DELETE_SECRET : '';
  const responsesTab = typeof winCfg?.RESPONSES_TAB === 'string' ? winCfg.RESPONSES_TAB : '';
  const sheetId = typeof winCfg?.SHEET_ID === 'string' ? winCfg.SHEET_ID : '';

  const snapshot: ConfigDiagSnapshot = {
    timestamp: new Date().toISOString(),
    configExists,
    deleteScriptUrl: sanitizeUrl(url),
    urlStartsOk: url.startsWith('https://script.google.com/macros/s/'),
    urlEndsOk: url.endsWith('/exec'),
    deleteSecretSet: secret.length > 0,
    deleteSecretLength: secret.length,
    responsesTab,
    sheetId,
  };

  state.config = snapshot;
  console.groupCollapsed(`[SSRL Diagnostics] Config check (${trigger})`);
  console.log('window.SSRL_CONFIG exists:', snapshot.configExists ? 'yes' : 'no');
  console.log('DELETE_SCRIPT_URL:', snapshot.deleteScriptUrl || '(empty)');
  console.log('  starts with https://script.google.com/macros/s/:', snapshot.urlStartsOk ? 'yes' : 'no');
  console.log('  ends with /exec:', snapshot.urlEndsOk ? 'yes' : 'no');
  console.log('DELETE_SECRET set:', snapshot.deleteSecretSet ? 'yes' : 'no', '| length:', snapshot.deleteSecretLength);
  console.log('RESPONSES_TAB:', snapshot.responsesTab || '(empty)');
  console.log('SHEET_ID:', snapshot.sheetId || '(empty)');
  console.groupEnd();

  emit();
  return snapshot;
}

export function runRecordIdDiagnostic(
  rawRecordId: string,
  source: 'sheet row' | 'local pending queue'
): RecordIdDiagSnapshot {
  const raw = String(rawRecordId ?? '');
  const normalized = normalizeId(raw);
  const unusualCharCodes: Array<{ index: number; char: string; code: number }> = [];
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (!/[A-Za-z0-9-]/.test(ch)) {
      unusualCharCodes.push({ index: i, char: ch, code: raw.charCodeAt(i) });
    }
  }

  const snapshot: RecordIdDiagSnapshot = {
    timestamp: new Date().toISOString(),
    rawRecordId: raw,
    normalizedRecordId: normalized,
    length: raw.length,
    unusualCharCodes,
    source,
  };

  state.lastRecordId = snapshot;
  console.groupCollapsed('[SSRL Diagnostics] Record ID check');
  console.log('raw recordId:', JSON.stringify(snapshot.rawRecordId));
  console.log('normalized:', JSON.stringify(snapshot.normalizedRecordId));
  console.log('length:', snapshot.length);
  console.log('unusual char codes:', unusualCharCodes.length > 0 ? unusualCharCodes : 'none');
  console.log('source:', snapshot.source);
  console.groupEnd();

  emit();
  return snapshot;
}

export function recordRequestDiagnostic(snapshot: RequestDiagSnapshot): void {
  state.lastRequest = snapshot;
  console.groupCollapsed('[SSRL Diagnostics] Delete request result');
  console.log('timestamp:', snapshot.timestamp);
  console.log('url:', snapshot.url);
  console.log('method:', snapshot.method, '| headers:', snapshot.headers, '| bodyKeys:', snapshot.bodyKeys);
  console.log('response status:', snapshot.responseStatus, '| type:', snapshot.responseType);
  console.log('response body:', snapshot.responseBody);
  if (snapshot.errorName || snapshot.errorMessage) {
    console.error('thrown error:', snapshot.errorName, snapshot.errorMessage, snapshot.errorStack);
  }
  if (snapshot.mappedMessage) {
    console.log('mapped banner message:', snapshot.mappedMessage);
  }
  console.groupEnd();
  emit();
}

export async function runConnectivityTest(): Promise<NonNullable<DeleteDiagnosticsState['connectivity']>> {
  const cfg = runConfigDiagnostic('manual');
  const url = cfg.deleteScriptUrl;

  const probe = async (methodLabel: 'GET' | 'POST (empty body)'): Promise<ConnectivityProbeResult> => {
    if (!url) {
      return {
        method: methodLabel,
        ok: false,
        status: null,
        type: null,
        body: '',
        errorName: 'ConfigError',
        errorMessage: 'DELETE_SCRIPT_URL is not configured in config.js.',
      };
    }
    try {
      const init: RequestInit =
        methodLabel === 'GET'
          ? { method: 'GET' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: '',
            };
      const res = await fetch(url, init);
      const body = (await res.text().catch(() => '')).slice(0, 1500);
      return {
        method: methodLabel,
        ok: res.ok,
        status: res.status,
        type: res.type,
        body,
        errorName: null,
        errorMessage: null,
      };
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      return {
        method: methodLabel,
        ok: false,
        status: null,
        type: null,
        body: '',
        errorName: e.name,
        errorMessage: e.message,
      };
    }
  };

  const get = await probe('GET');
  const post = await probe('POST (empty body)');
  const result = { timestamp: new Date().toISOString(), get, post };
  state.connectivity = result;

  console.groupCollapsed('[SSRL Diagnostics] Connectivity test');
  console.log('GET:', get);
  console.log('POST (empty body):', post);
  console.groupEnd();

  emit();
  return result;
}
