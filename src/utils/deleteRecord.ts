// Deletes one trip record from the Google Sheet through the Apps Script web app.
// Sends the body as text/plain so the browser does not run a CORS pre-check,
// which Apps Script cannot answer.

import { SHEET } from '../config/keys';
import { normalizeId } from './normalize';
import {
  recordRequestDiagnostic,
  runConfigDiagnostic,
  runRecordIdDiagnostic,
  sanitizeUrl,
} from './deleteDiagnostics';

type SSRLConfig = {
  DELETE_SCRIPT_URL?: string;
  DELETE_SECRET?: string;
};

type DeleteResponse = {
  ok: boolean;
  removed?: number;
  error?: string;
  message?: string;
};

export class DeleteError extends Error {}

const FETCH_UNREACHABLE_MSG =
  'Browser could not reach the script (network or CORS). Check DELETE_SCRIPT_URL and that the deployment is set to Anyone.';
const UNAUTHORIZED_MSG =
  'Secret does not match. Check DELETE_SECRET in config.js against SECRET in Code.gs.';
const TAB_NOT_FOUND_MSG =
  'Tab name in Code.gs does not match the sheet tab.';
const COLUMN_NOT_FOUND_MSG =
  'Sheet header is not exactly Record ID.';
const NO_ROW_FOUND_MSG =
  'No row with this Record ID was found in the sheet. Compare the ID shown in the app with the Record ID column.';

function mapResponseError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('unauthorized')) return UNAUTHORIZED_MSG;
  if (lower.includes('tab not found')) return TAB_NOT_FOUND_MSG;
  if (
    lower.includes('column "record id" not found') ||
    lower.includes("column 'record id' not found") ||
    lower.includes(`column "${SHEET.RECORD_ID_HEADER.toLowerCase()}" not found`)
  ) {
    return COLUMN_NOT_FOUND_MSG;
  }
  return rawMessage;
}

export async function deleteRecordFromSheet(
  recordId: string,
  source: 'sheet row' | 'local pending queue' = 'sheet row'
): Promise<number> {
  // Always capture config + recordId diagnostics before calling fetch (never logs secret value)
  runConfigDiagnostic('delete_click');
  runRecordIdDiagnostic(recordId, source);

  const config = (window as unknown as { SSRL_CONFIG?: SSRLConfig }).SSRL_CONFIG ?? {};
  const url = typeof config.DELETE_SCRIPT_URL === 'string' ? config.DELETE_SCRIPT_URL.trim() : '';
  const secret = typeof config.DELETE_SECRET === 'string' ? config.DELETE_SECRET : '';
  const safeUrl = sanitizeUrl(url);
  const method = 'POST';
  const headers: Record<string, string> = { 'Content-Type': 'text/plain;charset=utf-8' };
  const bodyKeys = ['secret', 'recordId'];
  const timestamp = new Date().toISOString();

  if (!url) {
    const mapped = 'DELETE_SCRIPT_URL is not configured in config.js.';
    recordRequestDiagnostic({
      timestamp,
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: null,
      responseType: null,
      responseBody: '',
      errorName: 'DeleteError',
      errorMessage: mapped,
      errorStack: null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }
  if (!secret) {
    const mapped = 'DELETE_SECRET is not configured in config.js.';
    recordRequestDiagnostic({
      timestamp,
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: null,
      responseType: null,
      responseBody: '',
      errorName: 'DeleteError',
      errorMessage: mapped,
      errorStack: null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }

  const id = normalizeId(recordId);
  if (!id) {
    const mapped = `${SHEET.RECORD_ID_HEADER} is missing.`;
    recordRequestDiagnostic({
      timestamp,
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: null,
      responseType: null,
      responseBody: '',
      errorName: 'DeleteError',
      errorMessage: mapped,
      errorStack: null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }

  console.log('[SSRL Diagnostics] Before fetch:', {
    url: safeUrl,
    method,
    headers,
    bodyKeys,
    recordId: id,
  });

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: JSON.stringify({ secret, recordId: id }),
    });
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    const isFailedToFetch =
      e.name === 'TypeError' && e.message.toLowerCase().includes('failed to fetch');
    const mapped = isFailedToFetch ? FETCH_UNREACHABLE_MSG : (e.message || 'Delete failed.');
    recordRequestDiagnostic({
      timestamp: new Date().toISOString(),
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: null,
      responseType: null,
      responseBody: '',
      errorName: e.name,
      errorMessage: e.message,
      errorStack: e.stack ?? null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }

  let rawText = '';
  try {
    rawText = await response.text();
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    const mapped = `HTTP ${response.status}: ${e.message}`;
    recordRequestDiagnostic({
      timestamp: new Date().toISOString(),
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: response.status,
      responseType: response.type,
      responseBody: '',
      errorName: e.name,
      errorMessage: e.message,
      errorStack: e.stack ?? null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }

  const trimmedBody = rawText.trim();
  const cappedBody = trimmedBody.slice(0, 2000);

  let data: DeleteResponse;
  try {
    data = JSON.parse(trimmedBody) as DeleteResponse;
  } catch {
    const mapped = mapResponseError(trimmedBody || `HTTP ${response.status}`);
    recordRequestDiagnostic({
      timestamp: new Date().toISOString(),
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: response.status,
      responseType: response.type,
      responseBody: cappedBody,
      errorName: 'SyntaxError',
      errorMessage: 'Response was not valid JSON.',
      errorStack: null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }

  if (!data.ok) {
    const exactError =
      (typeof data.error === 'string' && data.error.trim()) ||
      (typeof data.message === 'string' && data.message.trim()) ||
      trimmedBody ||
      `HTTP ${response.status}`;
    const mapped = mapResponseError(exactError);
    recordRequestDiagnostic({
      timestamp: new Date().toISOString(),
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: response.status,
      responseType: response.type,
      responseBody: cappedBody,
      errorName: 'DeleteError',
      errorMessage: exactError,
      errorStack: null,
      mappedMessage: mapped,
    });
    throw new DeleteError(mapped);
  }

  const removed = Number.isFinite(Number(data.removed)) ? Number(data.removed) : 0;
  if (removed === 0) {
    recordRequestDiagnostic({
      timestamp: new Date().toISOString(),
      url: safeUrl,
      method,
      headers,
      bodyKeys,
      responseStatus: response.status,
      responseType: response.type,
      responseBody: cappedBody,
      errorName: 'DeleteError',
      errorMessage: 'ok: true with removed: 0',
      errorStack: null,
      mappedMessage: NO_ROW_FOUND_MSG,
    });
    throw new DeleteError(NO_ROW_FOUND_MSG);
  }

  recordRequestDiagnostic({
    timestamp: new Date().toISOString(),
    url: safeUrl,
    method,
    headers,
    bodyKeys,
    responseStatus: response.status,
    responseType: response.type,
    responseBody: cappedBody,
    errorName: null,
    errorMessage: null,
    errorStack: null,
    mappedMessage: null,
  });

  return removed;
}
