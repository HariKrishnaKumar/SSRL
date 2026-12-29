import React, { useEffect, useState } from 'react';
import {
  DeleteDiagnosticsState,
  runConfigDiagnostic,
  runConnectivityTest,
  subscribeDeleteDiagnostics,
} from '../utils/deleteDiagnostics';

export const DeleteDiagnosticsPanel: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [diag, setDiag] = useState<DeleteDiagnosticsState | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    return subscribeDeleteDiagnostics(setDiag);
  }, []);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      runConfigDiagnostic('manual');
    }
  };

  const handleTestConnection = async () => {
    if (testing) return;
    setTesting(true);
    try {
      await runConnectivityTest();
    } finally {
      setTesting(false);
    }
  };

  const cfg = diag?.config;
  const rid = diag?.lastRecordId;
  const req = diag?.lastRequest;
  const conn = diag?.connectivity;

  const yesNo = (b: boolean) => (b ? 'yes' : 'no');

  return (
    <div className="pt-gutter-sm flex flex-col gap-gutter-sm">
      <div className="flex justify-center">
        <button
          type="button"
          onClick={handleToggle}
          className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
        >
          {open ? 'Hide Diagnostics' : 'Diagnose'}
        </button>
      </div>

      {open && (
        <section
          aria-label="Diagnostics"
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md md:p-gutter-lg shadow-sm flex flex-col gap-gutter-md font-body text-[12px]"
        >
          <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Diagnostics
            </h2>
            <div className="flex items-center gap-gutter-xs flex-wrap">
              <button
                type="button"
                onClick={() => runConfigDiagnostic('manual')}
                className="min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
              >
                Re-check config
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={handleTestConnection}
                className="min-h-[36px] px-gutter-sm rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-sm"
              >
                {testing ? 'Testing...' : 'Test connection'}
              </button>
            </div>
          </div>

          {/* Step 1: Config check */}
          <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-1 break-all">
            <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              1. Config check {cfg ? `(${new Date(cfg.timestamp).toLocaleTimeString('en-IN')})` : ''}
            </div>
            {cfg ? (
              <>
                <div>window.SSRL_CONFIG exists: <span className="font-mono font-semibold">{yesNo(cfg.configExists)}</span></div>
                <div>DELETE_SCRIPT_URL: <span className="font-mono">{cfg.deleteScriptUrl || '(empty)'}</span></div>
                <div>
                  Starts with https://script.google.com/macros/s/: <span className="font-mono font-semibold">{yesNo(cfg.urlStartsOk)}</span>
                  {' · '}Ends with /exec: <span className="font-mono font-semibold">{yesNo(cfg.urlEndsOk)}</span>
                </div>
                <div>
                  DELETE_SECRET set: <span className="font-mono font-semibold">{yesNo(cfg.deleteSecretSet)}</span>
                  {' · '}length: <span className="font-mono font-semibold">{cfg.deleteSecretLength}</span>
                </div>
                <div>RESPONSES_TAB: <span className="font-mono">{cfg.responsesTab || '(empty)'}</span></div>
                <div>SHEET_ID: <span className="font-mono">{cfg.sheetId || '(empty)'}</span></div>
              </>
            ) : (
              <div>Not checked yet.</div>
            )}
          </div>

          {/* Step 2: Record ID check */}
          <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-1 break-all">
            <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              2. Last Record ID check {rid ? `(${new Date(rid.timestamp).toLocaleTimeString('en-IN')})` : ''}
            </div>
            {rid ? (
              <>
                <div>Raw recordId: <span className="font-mono">{JSON.stringify(rid.rawRecordId)}</span></div>
                <div>Normalized: <span className="font-mono font-semibold">{JSON.stringify(rid.normalizedRecordId)}</span></div>
                <div>Length: <span className="font-mono">{rid.length}</span> · Source: <span className="font-mono">{rid.source}</span></div>
                <div>
                  Unusual char codes:{' '}
                  <span className="font-mono">
                    {rid.unusualCharCodes.length > 0 ? JSON.stringify(rid.unusualCharCodes) : 'none'}
                  </span>
                </div>
              </>
            ) : (
              <div>No Delete attempt yet in this session.</div>
            )}
          </div>

          {/* Step 3: Last request result */}
          <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-1 break-all">
            <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              3. Last Delete request {req ? `(${new Date(req.timestamp).toLocaleTimeString('en-IN')})` : ''}
            </div>
            {req ? (
              <>
                <div>URL: <span className="font-mono">{req.url || '(empty)'}</span></div>
                <div>Method: <span className="font-mono">{req.method}</span> · Body keys: <span className="font-mono">{req.bodyKeys.join(', ')}</span></div>
                <div>Headers: <span className="font-mono">{JSON.stringify(req.headers)}</span></div>
                <div>Response status: <span className="font-mono font-semibold">{req.responseStatus ?? 'none'}</span> · type: <span className="font-mono">{req.responseType ?? 'none'}</span></div>
                <div>Response body: <pre className="font-mono whitespace-pre-wrap bg-light-surface dark:bg-dark-surface p-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant max-h-40 overflow-auto">{req.responseBody || '(empty)'}</pre></div>
                {(req.errorName || req.errorMessage) && (
                  <div className="text-error">
                    Error: <span className="font-mono">{req.errorName}: {req.errorMessage}</span>
                    {req.errorStack && (
                      <pre className="font-mono text-[10px] whitespace-pre-wrap mt-1 max-h-28 overflow-auto">{req.errorStack}</pre>
                    )}
                  </div>
                )}
                {req.mappedMessage && (
                  <div>Banner message: <span className="font-semibold">{req.mappedMessage}</span></div>
                )}
              </>
            ) : (
              <div>No Delete request sent yet.</div>
            )}
          </div>

          {/* Step 4: Connectivity test */}
          <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-2 break-all">
            <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              4. Connectivity check {conn ? `(${new Date(conn.timestamp).toLocaleTimeString('en-IN')})` : ''}
            </div>
            {conn ? (
              <div className="flex flex-col gap-2">
                {[conn.get, conn.post].map((p) => (
                  <div key={p.method} className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xs">
                    <div className="font-semibold">
                      {p.method}:{' '}
                      <span className={p.errorMessage ? 'text-error' : 'text-success'}>
                        {p.errorMessage ? `FAILED (${p.errorName}: ${p.errorMessage})` : `HTTP ${p.status} (${p.type})`}
                      </span>
                    </div>
                    {p.body && (
                      <pre className="font-mono text-[11px] whitespace-pre-wrap mt-1 max-h-28 overflow-auto">{p.body}</pre>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div>Click &ldquo;Test connection&rdquo; to send a GET and an empty-body POST to DELETE_SCRIPT_URL.</div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
