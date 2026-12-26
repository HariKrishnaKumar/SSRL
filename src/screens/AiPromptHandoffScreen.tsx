import React, { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { AI_EXTRACTION_PROMPT } from '../utils/aiParser';
import { copyTextToClipboard } from '../utils/exportInvoice';

interface AiPromptHandoffScreenProps {
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onContinue: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const AiPromptHandoffScreen: React.FC<AiPromptHandoffScreenProps> = ({
  resolvedTheme,
  onOpenTheme,
  onBack,
  onContinue,
  onNavigateStep,
}) => {
  const [acknowledged, setAcknowledged] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(AI_EXTRACTION_PROMPT);
    if (ok) {
      setCopied(true);
    }
  };

  const openExternal = (url: string) => {
    if (!acknowledged) return;
    window.open(url, '_blank', 'noopener,noreferrer');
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

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        <h1
          className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
          data-design-text-token="headline-md"
        >
          Use an external AI app
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            {/* Amber Privacy Notice */}
            <section className="rounded-lg border border-warning bg-light-warning-container dark:bg-dark-warning-container p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-light-on-warning-container dark:text-dark-on-warning-container shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  warning
                </span>
                <p
                  className="font-body text-body-sm text-light-on-warning-container dark:text-dark-on-warning-container text-pretty"
                  data-design-text-token="body-sm"
                >
                  Your invoice image will be processed under the external AI app&apos;s own privacy, retention and training terms. Check them before using real invoice data.
                </p>
              </div>
              <label className="min-h-[44px] flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="w-5 h-5 rounded border-light-outline dark:border-dark-outline text-light-on-primary-container dark:text-primary focus:ring-primary"
                />
                <span
                  className="font-label text-label-md text-light-on-warning-container dark:text-dark-on-warning-container"
                  data-design-text-token="label-md"
                >
                  I understand and want to continue.
                </span>
              </label>
            </section>

            {/* External AI App Launchers (Desktop left column) */}
            <section className="hidden lg:flex flex-col gap-gutter-sm">
              <div className="grid grid-cols-3 gap-gutter-sm">
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={() => openExternal('https://chatgpt.com/')}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span data-design-text-token="label-md">ChatGPT</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={() => openExternal('https://gemini.google.com/')}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span data-design-text-token="label-md">Gemini</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={() => openExternal('https://claude.ai/')}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span data-design-text-token="label-md">Other AI</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
              </div>
              <p
                className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                data-design-text-token="body-sm"
              >
                App launch is best-effort. The app cannot attach the image or read the reply automatically.
              </p>
            </section>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Numbered Steps */}
            <section
              data-component-id="card-elevated"
              data-component-type="card"
              data-component-variant="elevated"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
            >
              <ol className="flex flex-col gap-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                <li className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span data-design-text-token="body-md">
                    Attach the same image in your AI app.
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span data-design-text-token="body-md">
                    Copy the prompt below and paste it.
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span data-design-text-token="body-md">
                    Copy the JSON reply and come back here.
                  </span>
                </li>
              </ol>

              <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md max-h-36 lg:max-h-none overflow-y-auto">
                <pre
                  className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap break-words"
                  data-design-text-token="mono-sm"
                >
                  {AI_EXTRACTION_PROMPT}
                </pre>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className={
                  copied
                    ? 'min-h-[44px] w-full rounded bg-success text-on-success font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm'
                    : 'min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change ease-state-change'
                }
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {copied ? 'check' : 'content_copy'}
                </span>
                <span data-design-text-token="label-lg">
                  {copied ? 'Copied' : 'Copy prompt'}
                </span>
              </button>
            </section>

            {/* External AI App Launchers (Mobile & Tablet) */}
            <section className="lg:hidden flex flex-col gap-gutter-sm">
              <div className="grid grid-cols-3 gap-gutter-sm">
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={() => openExternal('https://chatgpt.com/')}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span data-design-text-token="label-md">ChatGPT</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={() => openExternal('https://gemini.google.com/')}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span data-design-text-token="label-md">Gemini</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={() => openExternal('https://claude.ai/')}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span data-design-text-token="label-md">Other AI</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
              </div>
              <p
                className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                data-design-text-token="body-sm"
              >
                App launch is best-effort. The app cannot attach the image or read the reply automatically.
              </p>
            </section>

            {/* Tablet/Desktop inline continue button */}
            <div className="hidden md:flex justify-end">
              <button
                data-component-id="button-primary"
                data-component-type="button"
                data-component-variant="primary"
                type="button"
                disabled={!acknowledged}
                onClick={onContinue}
                className="min-h-[44px] px-gutter-xl rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span data-design-text-token="label-lg">I have copied the JSON reply</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <div className="md:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant p-page-margin">
        <button
          data-component-id="button-primary"
          data-component-type="button"
          data-component-variant="primary"
          type="button"
          disabled={!acknowledged}
          onClick={onContinue}
          className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <span data-design-text-token="label-lg">I have copied the JSON reply</span>
        </button>
      </div>
    </div>
  );
};
