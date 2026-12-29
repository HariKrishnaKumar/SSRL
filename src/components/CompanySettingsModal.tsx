import React, { useEffect, useState } from 'react';
import { CompanySettings, DEFAULT_COMPANY_SETTINGS } from '../types/invoice';
import {
  PendingQueueItem,
  SyncState,
  TripRecordPayload,
  getTodayDisplay,
} from '../types/tripRecord';
import { SyncFeedback } from './SyncFeedback';
import { PendingRecordsSection } from './PendingRecordsSection';
import { ACTION, SHEET } from '../config/keys';
import { SubmitResult, submitAndVerifyTripRecord } from '../utils/sheets';
import { ActivityLogEntry } from '../utils/activityLog';

interface CompanySettingsModalProps {
  open: boolean;
  settings: CompanySettings;
  pendingQueue: PendingQueueItem[];
  pendingLoading?: boolean;
  activityLog?: ActivityLogEntry[];
  onPushQueueItem: (
    item: PendingQueueItem,
    onStatus?: (msg: string) => void
  ) => Promise<SubmitResult>;
  onRemoveQueueItem: (queueId: string) => void;
  onTestSynced?: () => void;
  onSave: (next: CompanySettings) => void;
  onClose: () => void;
}

export const CompanySettingsModal: React.FC<CompanySettingsModalProps> = ({
  open,
  settings,
  pendingQueue,
  pendingLoading = false,
  activityLog = [],
  onPushQueueItem,
  onRemoveQueueItem,
  onTestSynced,
  onSave,
  onClose,
}) => {
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [subtitle, setSubtitle] = useState(settings.subtitle);
  const [address, setAddress] = useState(settings.address);
  const [serviceLine, setServiceLine] = useState(settings.serviceLine);
  const [phone, setPhone] = useState(settings.phone);

  const [testState, setTestState] = useState<SyncState>('idle');
  const [testMessage, setTestMessage] = useState('');
  const [testError, setTestError] = useState('');
  const [testRecordId, setTestRecordId] = useState('');

  useEffect(() => {
    if (open) {
      setCompanyName(settings.companyName);
      setSubtitle(settings.subtitle);
      setAddress(settings.address);
      setServiceLine(settings.serviceLine);
      setPhone(settings.phone);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      companyName: companyName.trim() || DEFAULT_COMPANY_SETTINGS.companyName,
      subtitle: subtitle.trim() || DEFAULT_COMPANY_SETTINGS.subtitle,
      address: address.trim() || DEFAULT_COMPANY_SETTINGS.address,
      serviceLine: serviceLine.trim() || DEFAULT_COMPANY_SETTINGS.serviceLine,
      phone: phone.trim() || DEFAULT_COMPANY_SETTINGS.phone,
    });
    onClose();
  };

  const handleRunTestSync = async () => {
    if (testState === 'sending') return;
    const ts = Date.now().toString(36).toUpperCase();
    const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
    const id = `TEST-${ts}-${rnd}`;
    const payload: TripRecordPayload = {
      date: getTodayDisplay(),
      vehicle: 'TEST-SYNC',
      party: 'Diagnostic Test Sync',
      ownerName: 'nil',
      ownerNumber: 'nil',
      driverName: 'nil',
      driverNumber: 'nil',
      totalWeight: 'nil',
      totalWeightPerTon: 'nil',
      to: 'nil',
      tripAmount: '0',
      halting: 'nil',
      commission: '0',
      mamul: 'nil',
      advance: 'nil',
      total: '0',
      recordId: id,
      action: ACTION.NEW,
    };

    setTestRecordId(id);
    setTestState('sending');
    setTestError('');
    setTestMessage(`Submitting ${id}...`);

    const res = await submitAndVerifyTripRecord(
      payload,
      (msg) => setTestMessage(`${id} · ${msg}`),
      { skipQueue: true }
    );
    if (res.status === 'synced') {
      setTestState('synced');
      setTestMessage(`Confirmed in sheet! ${SHEET.RECORD_ID_HEADER}: ${id}`);
      onTestSynced?.();
    } else {
      setTestState('failed');
      setTestError(`${res.reason || 'Unknown error'} (${SHEET.RECORD_ID_HEADER}: ${id})`);
    }
  };

  return (
    <div
      className="ssrl-fade-enter fixed inset-0 bg-light-on-background/45 dark:bg-dark-background/75 z-40 flex items-end md:items-center justify-center md:p-page-margin print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="ssrl-sheet-enter w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-lg md:rounded-lg border-t md:border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-lg"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto mb-gutter-xs md:hidden" />
          <header className="flex items-center justify-between">
            <h2
              id="settings-title"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
              data-design-text-token="title-lg"
            >
              Settings
            </h2>
            <button
              type="button"
              onClick={() => {
                setCompanyName(DEFAULT_COMPANY_SETTINGS.companyName);
                setSubtitle(DEFAULT_COMPANY_SETTINGS.subtitle);
                setAddress(DEFAULT_COMPANY_SETTINGS.address);
                setServiceLine(DEFAULT_COMPANY_SETTINGS.serviceLine);
                setPhone(DEFAULT_COMPANY_SETTINGS.phone);
              }}
              className="font-label text-label-md text-light-on-primary-container dark:text-primary hover:underline"
            >
              Reset defaults
            </button>
          </header>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Company name
            </span>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Subtitle
            </span>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Address
            </span>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm p-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Service line
            </span>
            <input
              type="text"
              value={serviceLine}
              onChange={(e) => setServiceLine(e.target.value)}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Mobile
            </span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md tabular-nums px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-gutter-md rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg"
            >
              Save
            </button>
          </div>
        </form>

        {/* Diagnostics: Test sync */}
        <section className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
            <div>
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Diagnostics
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Submit one TEST- row to verify Form POST and Sheet read confirmation.
              </p>
            </div>
            <button
              type="button"
              disabled={testState === 'sending'}
              onClick={handleRunTestSync}
              className="min-h-[40px] px-gutter-md rounded border border-primary text-light-on-primary-container dark:text-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-60 font-label text-label-md inline-flex items-center gap-gutter-xs shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">
                {testState === 'sending' ? 'sync' : 'network_check'}
              </span>
              <span>{testState === 'sending' ? 'Testing...' : 'Test sync'}</span>
            </button>
          </div>
          {testState !== 'idle' && (
            <SyncFeedback
              state={testState}
              statusMessage={testMessage}
              errorReason={testError}
              onRetry={testState === 'failed' ? handleRunTestSync : undefined}
            />
          )}
          {testRecordId && (
            <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
              Last test {SHEET.RECORD_ID_HEADER}: {testRecordId}
            </p>
          )}
        </section>

        {/* Pending records manual push queue */}
        <PendingRecordsSection
          variant="settings"
          pendingQueue={pendingQueue}
          loading={pendingLoading}
          onPushItem={onPushQueueItem}
          onRemoveItem={onRemoveQueueItem}
        />

        {/* Collapsible local delete activity log */}
        <details className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
          <summary className="cursor-pointer font-title text-title-md text-light-on-surface dark:text-dark-on-surface select-none">
            Activity log ({activityLog.length})
          </summary>
          {activityLog.length === 0 ? (
            <p className="mt-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No delete activity recorded yet.
            </p>
          ) : (
            <ul className="mt-gutter-sm flex flex-col gap-gutter-xs max-h-48 overflow-y-auto">
              {activityLog.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs flex flex-col gap-0.5 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface break-all">
                      {entry.recordId}
                    </span>
                    <span
                      className={
                        entry.ok
                          ? 'text-success font-label shrink-0'
                          : 'text-error font-label shrink-0'
                      }
                    >
                      {entry.ok ? 'OK' : 'Failed'}
                    </span>
                  </div>
                  <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {entry.result}
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {new Date(entry.timestamp).toLocaleString('en-IN')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </details>
      </div>
    </div>
  );
};
