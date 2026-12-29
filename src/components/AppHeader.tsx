import React from 'react';
import { useAppZoom } from '../context/AppZoomContext';

interface AppHeaderProps {
  /** 0 = Home (no back arrow, no step bar), 1..4 = workflow step */
  activeStep: 0 | 1 | 2 | 3 | 4;
  resolvedTheme: 'light' | 'dark';
  onBack?: () => void;
  onOpenTheme: () => void;
  onZoomIn?: () => void;
  zoomPercent?: number;
  pendingCount?: number;
  onOpenRecords?: () => void;
  onOpenCommission?: () => void;
  onNavigateStep?: (step: 1 | 2 | 3 | 4) => void;
  backLabel?: string;
  /** Optional extra control placed at the far right end of the header (used by Home profile button) */
  rightSlot?: React.ReactNode;
  /** Matches Stitch desktop/tablet container widths per screen */
  maxWidthClass?: string;
}

const STEPS: { num: 1 | 2 | 3 | 4; label: string }[] = [
  { num: 1, label: '1 Enter or Extract' },
  { num: 2, label: '2 Verify' },
  { num: 3, label: '3 Generate' },
  { num: 4, label: '4 Export and share' },
];

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeStep,
  resolvedTheme,
  onBack,
  onOpenTheme,
  onZoomIn,
  zoomPercent,
  pendingCount = 0,
  onOpenRecords,
  onOpenCommission,
  onNavigateStep,
  backLabel = 'Back',
  rightSlot,
  maxWidthClass = 'md:max-w-3xl lg:max-w-6xl',
}) => {
  const themeIcon = resolvedTheme === 'dark' ? 'dark_mode' : 'light_mode';
  const { appZoom, canZoomIn, canZoomOut, zoomIn, zoomOut, resetZoom } = useAppZoom();

  const renderAppZoomControl = (compactMobile = false) => (
    <div
      role="group"
      aria-label="App text and layout zoom"
      className={`inline-flex items-center rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container shrink-0 ${
        compactMobile ? '' : 'hidden md:inline-flex'
      }`}
    >
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out (−10%)"
        disabled={!canZoomOut}
        onClick={zoomOut}
        className="min-h-[44px] min-w-[44px] rounded-l inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed font-title text-[18px] leading-none"
      >
        −
      </button>
      <button
        type="button"
        aria-label="Reset zoom"
        title={`Reset zoom to 100% (currently ${appZoom}%)`}
        onClick={resetZoom}
        className="min-h-[44px] min-w-[48px] px-1.5 border-x border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center font-label text-[12px] font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
      >
        {appZoom}%
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in (+10%)"
        disabled={!canZoomIn}
        onClick={zoomIn}
        className="min-h-[44px] min-w-[44px] rounded-r inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed font-title text-[18px] leading-none"
      >
        +
      </button>
    </div>
  );

  const renderRecordsNavBtn = () =>
    onOpenRecords ? (
      <button
        type="button"
        aria-label="Records"
        title="Trip records"
        onClick={onOpenRecords}
        className="relative min-h-[40px] px-2 md:px-gutter-sm rounded inline-flex items-center gap-1 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-md shrink-0"
      >
        <span className="material-symbols-outlined text-[20px]">table_rows</span>
        <span className="hidden sm:inline">Records</span>
        {pendingCount > 0 && (
          <span
            aria-label={`${pendingCount} pending offline`}
            className="min-w-[18px] h-[18px] px-1 rounded-full bg-warning text-on-warning text-[11px] font-bold inline-flex items-center justify-center tabular-nums"
          >
            {pendingCount}
          </span>
        )}
      </button>
    ) : null;

  const renderCommissionNavBtn = () =>
    onOpenCommission ? (
      <button
        type="button"
        aria-label="Commission invoice view"
        title="Commission invoice view"
        onClick={onOpenCommission}
        className="hidden md:inline-flex min-h-[40px] px-gutter-sm rounded items-center gap-1 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-md shrink-0"
      >
        <span className="material-symbols-outlined text-[20px]">receipt_long</span>
        <span>Commission</span>
      </button>
    ) : null;

  if (activeStep === 0) {
    return (
      <header className="ssrl-app-header sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant print:hidden">
        <div
          className={`w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-xs md:py-gutter-sm flex flex-col gap-1 ${maxWidthClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-gutter-xs md:gap-gutter-sm min-w-0">
              {onBack && (
                <button
                  data-component-id="button-icon"
                  data-component-type="button"
                  data-component-variant="icon"
                  type="button"
                  aria-label={backLabel}
                  onClick={onBack}
                  className="min-h-[44px] min-w-[44px] -ml-1 rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
                >
                  <span className="material-symbols-outlined text-[22px]">arrow_back</span>
                </button>
              )}
              <img
                src="./icons/ssrl_logo.webp"
                alt="S.S.S.R.L"
                className="w-8 h-8 md:w-10 md:h-10 object-contain shrink-0"
              />
              <span
                className="font-title text-[13px] md:text-title-md leading-tight text-light-on-surface dark:text-dark-on-surface truncate"
                data-design-text-token="title-md"
              >
                S.S.S.R.L Invoice Generator
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {renderRecordsNavBtn()}
              {renderCommissionNavBtn()}
              <button
                data-component-id="button-icon"
                data-component-type="button"
                data-component-variant="icon"
                type="button"
                aria-label="Theme menu"
                onClick={onOpenTheme}
                className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[22px]">{themeIcon}</span>
              </button>
              {renderAppZoomControl(false)}
              {rightSlot}
            </div>
          </div>

          <div className="md:hidden flex items-center justify-between pt-1 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <span className="font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              App zoom
            </span>
            {renderAppZoomControl(true)}
          </div>
        </div>
      </header>
    );
  }

  const renderStepNav = (extraClass = '') => (
    <nav
      aria-label="Workflow steps"
      className={`flex items-center flex-wrap font-label text-label-md ${extraClass}`}
    >
      {STEPS.map((s, idx) => {
        const isCurrent = s.num === activeStep;
        const isCompleted = s.num < activeStep;
        const colorClass = isCurrent
          ? 'text-light-on-primary-container dark:text-primary font-semibold'
          : isCompleted
          ? 'text-light-on-primary-container dark:text-primary'
          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
        const clickable = Boolean(onNavigateStep && s.num <= activeStep);
        return (
          <React.Fragment key={s.num}>
            {idx > 0 && (
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                ·
              </span>
            )}
            {clickable ? (
              <button
                type="button"
                onClick={() => onNavigateStep?.(s.num)}
                className={`${colorClass} hover:underline`}
                data-design-text-token="label-md"
              >
                {s.label}
              </button>
            ) : (
              <span className={colorClass} data-design-text-token="label-md">
                {s.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );

  return (
    <header className="ssrl-app-header sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant print:hidden">
      <div
        className={`w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-sm ${maxWidthClass}`}
      >
        <div className="flex items-center justify-between gap-2 md:gap-gutter-md flex-nowrap">
          <div className="flex items-center gap-gutter-xs md:gap-gutter-sm min-w-0">
            {onBack && (
              <button
                data-component-id="button-icon"
                data-component-type="button"
                data-component-variant="icon"
                type="button"
                aria-label={backLabel}
                onClick={onBack}
                className="min-h-[44px] min-w-[44px] -ml-2 rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[22px]">arrow_back</span>
              </button>
            )}
            <img
              src="./icons/ssrl_logo.webp"
              alt="S.S.S.R.L"
              className="w-8 h-8 md:w-9 md:h-9 object-contain shrink-0"
            />
            <span
              className="font-title text-[13px] md:text-title-md leading-tight text-light-on-surface dark:text-dark-on-surface truncate"
              data-design-text-token="title-md"
            >
              S.S.S.R.L Invoice Generator
            </span>
          </div>

          <div className="hidden lg:flex items-center justify-center shrink-0">
            {renderStepNav('gap-gutter-sm')}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              data-component-id="button-icon"
              data-component-type="button"
              data-component-variant="icon"
              type="button"
              aria-label="Theme menu"
              onClick={onOpenTheme}
              className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-[22px]">{themeIcon}</span>
            </button>
            {renderAppZoomControl(false)}
            {onZoomIn && (
              <button
                data-component-id="button-icon"
                data-component-type="button"
                data-component-variant="icon"
                type="button"
                aria-label="Zoom in invoice preview"
                title={zoomPercent ? `Zoom in (${zoomPercent}%)` : 'Zoom in'}
                onClick={onZoomIn}
                className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[22px]">zoom_in</span>
              </button>
            )}
          </div>
        </div>

        <div className="hidden md:flex lg:hidden pt-1 justify-center">
          {renderStepNav('gap-gutter-sm')}
        </div>

        <div className="md:hidden flex flex-col gap-1 pt-1 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
          {renderStepNav('py-0.5 gap-gutter-xs')}
          <div className="flex items-center justify-between">
            <span className="font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              App zoom
            </span>
            {renderAppZoomControl(true)}
          </div>
        </div>
      </div>
    </header>
  );
};
