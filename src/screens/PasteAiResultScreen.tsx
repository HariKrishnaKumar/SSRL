import React, { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { InvoiceDraft } from '../types/invoice';
import { parseAiResult } from '../utils/aiParser';

interface PasteAiResultScreenProps {
  draft: InvoiceDraft;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onParsedDraft: (next: InvoiceDraft) => void;
  onOpenVerification: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const PasteAiResultScreen: React.FC<PasteAiResultScreenProps> = ({
  draft,
  resolvedTheme,
  onOpenTheme,
  onBack,
  onParsedDraft,
  onOpenVerification,
  onNavigateStep,
}) => {
  const [pasteText, setPasteText] = useState(draft.aiRawPaste || '');
  const [errorInfo, setErrorInfo] = useState<{ path: string; message: string } | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ rowCount: number; warningCount: number } | null>(
    null
  );

  const handleValidate = () => {
    setErrorInfo(null);
    setSuccessInfo(null);
    const result = parseAiResult(pasteText, draft);
    if (!result.ok) {
      setErrorInfo({ path: result.errorPath, message: result.errorMessage });
      return;
    }
    onParsedDraft(result.draft);
    setSuccessInfo({ rowCount: result.rowCount, warningCount: result.warningCount });
  };

  const handleClear = () => {
    setPasteText('');
    setErrorInfo(null);
    setSuccessInfo(null);
  };

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none mx-auto">
      <AppHeader
        activeStep={1}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-5xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-4xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl flex flex-col gap-gutter-lg">
        <h1
          className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
          data-design-text-token="headline-md"
        >
          Paste AI result
        </h1>

        <section
          data-component-id="card-elevated"
          data-component-type="card"
          data-component-variant="elevated"
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md"
        >
          <label className="flex flex-col gap-gutter-xs">
            <span
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              data-design-text-token="label-md"
            >
              AI JSON response
            </span>
            <textarea
              rows={6}
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value);
                if (successInfo) setSuccessInfo(null);
              }}
              placeholder="Paste the JSON reply here"
              className="w-full md:min-h-[220px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm p-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            <button
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="button"
              onClick={handleValidate}
              className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
            >
              <span data-design-text-token="label-lg">Validate and load</span>
            </button>
            <button
              data-component-id="button-secondary"
              data-component-type="button"
              data-component-variant="secondary"
              type="button"
              onClick={handleClear}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg inline-flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change"
            >
              <span data-design-text-token="label-lg">Clear text</span>
            </button>
          </div>
        </section>

        {/* Validation Error State */}
        {errorInfo && (
          <section
            role="alert"
            className="rounded-lg border border-error bg-light-error-container dark:bg-dark-error-container p-gutter-lg flex flex-col gap-gutter-xs"
          >
            <div className="flex items-center gap-gutter-sm text-light-on-error-container dark:text-dark-on-error-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                error
              </span>
              <span className="font-title text-title-md" data-design-text-token="title-md">
                Validation error
              </span>
            </div>
            <p
              className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              data-design-text-token="body-sm"
            >
              {errorInfo.message}{' '}
              {errorInfo.path && !errorInfo.message.includes(errorInfo.path) && (
                <span className="font-mono font-semibold">{errorInfo.path}</span>
              )}
            </p>
            <p
              className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              data-design-text-token="body-sm"
            >
              Your pasted text is kept.
            </p>
          </section>
        )}

        {/* Validation Success State */}
        {successInfo && (
          <section className="rounded-lg border border-success bg-light-success-container dark:bg-dark-success-container p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm text-light-on-success-container dark:text-dark-on-success-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                check_circle
              </span>
              <span className="font-title text-title-md" data-design-text-token="title-md">
                Loaded {successInfo.rowCount}{' '}
                {successInfo.rowCount === 1 ? 'row' : 'rows'} · {successInfo.warningCount}{' '}
                {successInfo.warningCount === 1 ? 'warning' : 'warnings'}
              </span>
            </div>
            <button
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="button"
              onClick={onOpenVerification}
              className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
            >
              <span data-design-text-token="label-lg">Open verification</span>
            </button>
          </section>
        )}
      </main>
    </div>
  );
};
