import React from 'react';
import { SyncState } from '../types/tripRecord';

interface SyncFeedbackProps {
  state: SyncState;
  title?: string;
  statusMessage?: string;
  errorReason?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  compact?: boolean;
}

export const SyncFeedback: React.FC<SyncFeedbackProps> = ({
  state,
  title,
  statusMessage,
  errorReason,
  onRetry,
  onDismiss,
  compact = false,
}) => {
  if (state === 'idle') return null;

  const iconSize = compact ? 24 : 36;

  if (state === 'sending') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container ${
          compact ? 'px-gutter-sm py-gutter-xs' : 'px-gutter-md py-gutter-sm'
        }`}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          className="ssrl-spinner shrink-0 text-primary"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeOpacity="0.25"
            strokeWidth="3"
          />
          <path
            d="M21 12a9 9 0 0 0-9-9"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <div className="flex flex-col min-w-0">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            {statusMessage || 'Syncing to sheet...'}
          </span>
          {!compact && (
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Waiting for Google Sheet confirmation
            </span>
          )}
        </div>
      </div>
    );
  }

  if (state === 'synced') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center gap-gutter-sm rounded-md border border-success bg-light-success-container dark:bg-dark-success-container ${
          compact ? 'px-gutter-sm py-gutter-xs' : 'px-gutter-md py-gutter-sm'
        }`}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 52 52"
          className="ssrl-badge-pop shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="26"
            cy="26"
            r="22"
            stroke="#16A34A"
            strokeWidth="4"
            className="ssrl-circle-draw"
          />
          <path
            d="M16 27l7 7 14-15"
            stroke="#16A34A"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ssrl-mark-draw"
          />
        </svg>
        <div className="flex flex-col min-w-0">
          <span className="font-label text-label-md font-semibold text-light-on-success-container dark:text-dark-on-success-container">
            {title || 'Synced'}
          </span>
          {!compact && (
            <span className="font-body text-body-sm text-light-on-success-container/90 dark:text-dark-on-success-container/90">
              {statusMessage || 'Confirmed in Google Sheet.'}
            </span>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            aria-label="Dismiss"
            onClick={onDismiss}
            className="ml-auto min-h-[32px] min-w-[32px] rounded inline-flex items-center justify-center text-light-on-success-container dark:text-dark-on-success-container hover:bg-black/5"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`flex items-center justify-between gap-gutter-sm flex-wrap rounded-md border border-error bg-light-error-container dark:bg-dark-error-container ${
        compact ? 'px-gutter-sm py-gutter-xs' : 'px-gutter-md py-gutter-sm'
      }`}
    >
      <div className="flex items-center gap-gutter-sm min-w-0">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 52 52"
          className="ssrl-badge-pop shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="26"
            cy="26"
            r="22"
            stroke="#DC2626"
            strokeWidth="4"
            className="ssrl-circle-draw"
          />
          <path
            d="M18 18l16 16M34 18l-16 16"
            stroke="#DC2626"
            strokeWidth="4.5"
            strokeLinecap="round"
            className="ssrl-mark-draw"
          />
        </svg>
        <div className="flex flex-col min-w-0">
          <span className="font-label text-label-md font-semibold text-light-on-error-container dark:text-dark-on-error-container">
            {title || 'Failed'}
          </span>
          <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container break-words">
            {errorReason || 'Could not confirm row in sheet. Saved to offline queue.'}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-gutter-xs shrink-0">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[36px] px-gutter-md rounded bg-error text-on-error font-label text-label-md shrink-0 hover:opacity-90"
          >
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            aria-label="Dismiss"
            onClick={onDismiss}
            className="min-h-[32px] min-w-[32px] rounded inline-flex items-center justify-center text-light-on-error-container dark:text-dark-on-error-container hover:bg-black/5"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        )}
      </div>
    </div>
  );
};
