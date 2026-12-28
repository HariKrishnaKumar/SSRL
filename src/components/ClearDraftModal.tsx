import React, { useEffect } from 'react';

interface ClearDraftModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ClearDraftModal: React.FC<ClearDraftModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="ssrl-fade-enter fixed inset-0 bg-light-on-background/45 dark:bg-dark-background/75 z-30 flex items-center justify-center p-page-margin print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        data-component-id="modal-alert"
        data-component-type="modal"
        data-component-variant="alert"
        aria-labelledby="clear-title"
        aria-describedby="clear-desc"
        className="ssrl-sheet-enter w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
      >
        <header>
          <h2
            id="clear-title"
            className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            data-design-text-token="title-lg"
          >
            Clear this invoice?
          </h2>
        </header>
        <p
          id="clear-desc"
          className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
          data-design-text-token="body-md"
        >
          The current draft will be removed from this device. Export or share first if you need it.
        </p>
        <footer className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm">
          <button
            data-component-id="button-secondary"
            data-component-type="button"
            data-component-variant="secondary"
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change"
          >
            <span data-design-text-token="label-lg">Cancel</span>
          </button>
          <button
            data-component-id="button-destructive"
            data-component-type="button"
            data-component-variant="destructive"
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] px-gutter-md rounded bg-error text-on-error font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change ease-state-change"
          >
            <span data-design-text-token="label-lg">Clear draft</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
