import React, { useState } from 'react';
import { PendingQueueItem, SyncState } from '../types/tripRecord';
import { SyncFeedback } from './SyncFeedback';
import { SkeletonCardList } from './Skeleton';
import { SHEET } from '../config/keys';
import { normalizeId } from '../utils/normalize';
import { SubmitResult } from '../utils/sheets';

interface PendingRecordsSectionProps {
  pendingQueue: PendingQueueItem[];
  loading?: boolean;
  onPushItem: (
    item: PendingQueueItem,
    onStatus?: (msg: string) => void
  ) => Promise<SubmitResult>;
  onRemoveItem: (queueId: string) => void;
  /** Render compact card style inside Settings modal vs full card on Home screen */
  variant?: 'home' | 'settings';
}

interface RowFeedback {
  state: SyncState;
  message?: string;
  error?: string;
}

export const PendingRecordsSection: React.FC<PendingRecordsSectionProps> = ({
  pendingQueue,
  loading = false,
  onPushItem,
  onRemoveItem,
  variant = 'home',
}) => {
  const [pushingAll, setPushingAll] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<string, RowFeedback>>({});
  const [recentSynced, setRecentSynced] = useState<
    { queueId: string; recordId: string; vehicle: string; date: string }[]
  >([]);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const isBusy = pushingAll || activeId !== null;

  const pushSingle = async (item: PendingQueueItem) => {
    setActiveId(item.queueId);
    setRowFeedback((prev) => ({
      ...prev,
      [item.queueId]: { state: 'sending', message: 'Sending to sheet...' },
    }));
    try {
      const res = await onPushItem(item, (msg) =>
        setRowFeedback((prev) => ({
          ...prev,
          [item.queueId]: { state: 'sending', message: msg },
        }))
      );
      if (res.status === 'synced') {
        setRowFeedback((prev) => {
          const next = { ...prev };
          delete next[item.queueId];
          return next;
        });
        setRecentSynced((prev) => [
          {
            queueId: item.queueId,
            recordId: item.payload.recordId,
            vehicle: item.payload.vehicle,
            date: item.payload.date,
          },
          ...prev.filter((r) => normalizeId(r.recordId) !== normalizeId(item.payload.recordId)),
        ]);
      } else {
        setRowFeedback((prev) => ({
          ...prev,
          [item.queueId]: {
            state: 'failed',
            error: res.reason || `Row not confirmed in ${SHEET.TAB_NAME}.`,
          },
        }));
      }
    } finally {
      setActiveId(null);
    }
  };

  const handlePushAll = async () => {
    if (isBusy || pendingQueue.length === 0) return;
    const snapshot = [...pendingQueue];
    setPushingAll(true);
    setProgress({ current: 0, total: snapshot.length });
    try {
      for (let i = 0; i < snapshot.length; i++) {
        setProgress({ current: i + 1, total: snapshot.length });
        await pushSingle(snapshot[i]);
      }
    } finally {
      setPushingAll(false);
      setProgress(null);
    }
  };

  // On Home, only show when there are pending items, loading, or freshly synced feedback to display
  if (variant === 'home' && !loading && pendingQueue.length === 0 && recentSynced.length === 0) {
    return null;
  }

  const wrapperClass =
    variant === 'home'
      ? 'rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md'
      : 'pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm';

  return (
    <section className={wrapperClass} aria-label="Pending records">
      <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
        <div className="flex items-center gap-gutter-sm">
          {variant === 'home' ? (
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Pending records ({pendingQueue.length})
            </h2>
          ) : (
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Pending records ({pendingQueue.length})
            </h3>
          )}
          {progress && (
            <span className="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px] tabular-nums">
              {progress.current} of {progress.total}
            </span>
          )}
        </div>

        <div className="flex items-center gap-gutter-xs flex-wrap">
          {recentSynced.length > 0 && pendingQueue.length === 0 && (
            <button
              type="button"
              onClick={() => setRecentSynced([])}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
            >
              Clear synced
            </button>
          )}
          {pendingQueue.length > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handlePushAll}
              className="min-h-[38px] px-gutter-md rounded bg-primary hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-on-primary font-label text-label-md inline-flex items-center gap-gutter-xs shrink-0"
            >
              <span className={`material-symbols-outlined text-[18px] ${pushingAll ? 'ssrl-spinner' : ''}`}>
                {pushingAll ? 'sync' : 'cloud_upload'}
              </span>
              <span>
                {progress
                  ? `Pushing ${progress.current} of ${progress.total}`
                  : 'Push all pending'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Freshly confirmed items showing animated green tick */}
      {recentSynced.length > 0 && (
        <div className="flex flex-col gap-gutter-xs">
          {recentSynced.map((rec) => (
            <div
              key={rec.queueId}
              className="rounded-md border border-success bg-light-success-container/60 dark:bg-dark-success-container/50 p-gutter-sm flex items-center justify-between gap-gutter-sm flex-wrap"
            >
              <div className="flex flex-col min-w-0">
                <span className="font-mono text-mono-sm font-semibold text-light-on-surface dark:text-dark-on-surface break-all">
                  {rec.recordId}
                </span>
                <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {rec.vehicle || '-'} · {rec.date || '-'}
                </span>
              </div>
              <SyncFeedback compact state="synced" statusMessage="Synced" />
            </div>
          ))}
        </div>
      )}

      {loading && pendingQueue.length === 0 ? (
        <SkeletonCardList count={2} compact={variant === 'settings'} />
      ) : pendingQueue.length === 0 ? (
        variant === 'settings' ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No pending records in queue.
          </p>
        ) : null
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {pendingQueue.map((item) => {
            const fb = rowFeedback[item.queueId];
            const isFailed = fb?.state === 'failed' || item.status === 'failed';
            const isSending = fb?.state === 'sending' || activeId === item.queueId;
            const reason =
              fb?.error || item.lastError || 'Waiting to sync to Google Sheet.';
            const confirmingRemove = confirmRemoveId === item.queueId;

            return (
              <div
                key={item.queueId}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm md:p-gutter-md flex flex-col gap-gutter-xs"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {item.payload.vehicle || '-'} · {item.payload.date || '-'}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                      {item.payload.recordId}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-label text-[11px] shrink-0 ${
                      isFailed
                        ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                        : 'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container'
                    }`}
                  >
                    {isSending ? 'Pushing' : isFailed ? 'Failed' : 'Pending'}
                  </span>
                </div>

                {fb && fb.state !== 'idle' ? (
                  <SyncFeedback
                    compact
                    state={fb.state}
                    statusMessage={fb.message}
                    errorReason={fb.error}
                    onRetry={
                      fb.state === 'failed' && !isBusy
                        ? () => pushSingle(item)
                        : undefined
                    }
                  />
                ) : (
                  <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
                    {reason}
                  </p>
                )}

                <div className="flex items-center justify-between gap-gutter-xs pt-1 flex-wrap">
                  <div className="flex items-center gap-gutter-xs flex-wrap">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => pushSingle(item)}
                      className="min-h-[34px] px-gutter-md rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-sm inline-flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {isFailed ? 'refresh' : 'upload'}
                      </span>
                      <span>{isSending ? 'Pushing...' : isFailed ? 'Retry' : 'Push'}</span>
                    </button>

                    {!confirmingRemove ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmRemoveId(item.queueId)}
                        className="min-h-[34px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-error font-label text-label-sm hover:bg-light-error-container dark:hover:bg-dark-error-container disabled:opacity-60"
                      >
                        Remove
                      </button>
                    ) : (
                      <div className="flex items-center gap-gutter-xs flex-wrap">
                        <span className="font-body text-[12px] text-light-on-error-container dark:text-dark-on-error-container">
                          Remove from queue?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmRemoveId(null);
                            onRemoveItem(item.queueId);
                          }}
                          className="min-h-[32px] px-gutter-sm rounded bg-error text-on-error font-label text-label-sm"
                        >
                          Yes, remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="min-h-[32px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
