import React from 'react';

interface AppHeaderProps {
  /** 0 = Home (no back arrow, no step bar), 1..4 = workflow step */
  activeStep: 0 | 1 | 2 | 3 | 4;
  resolvedTheme: 'light' | 'dark';
  onBack?: () => void;
  onOpenTheme: () => void;
  onNavigateStep?: (step: 1 | 2 | 3 | 4) => void;
  backLabel?: string;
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
  onNavigateStep,
  backLabel = 'Back',
  maxWidthClass = 'md:max-w-3xl lg:max-w-6xl',
}) => {
  const themeIcon = resolvedTheme === 'dark' ? 'dark_mode' : 'light_mode';

  if (activeStep === 0) {
    return (
      <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant print:hidden">
        <div
          className={`w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex items-center justify-between ${maxWidthClass}`}
        >
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded bg-primary text-on-primary font-headline text-label-md font-bold flex items-center justify-center shrink-0">
              SSRL
            </div>
            <span
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
              data-design-text-token="title-md"
            >
              Invoice Studio
            </span>
          </div>
          <button
            data-component-id="button-icon"
            data-component-type="button"
            data-component-variant="icon"
            type="button"
            aria-label="Theme menu"
            onClick={onOpenTheme}
            className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[22px]">{themeIcon}</span>
          </button>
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
    <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant print:hidden">
      <div
        className={`w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-sm ${maxWidthClass}`}
      >
        <div className="flex items-center justify-between gap-y-2 md:gap-gutter-md flex-wrap md:flex-nowrap">
          <div className="flex items-center gap-gutter-xs md:gap-gutter-sm shrink-0">
            {onBack && (
              <button
                data-component-id="button-icon"
                data-component-type="button"
                data-component-variant="icon"
                type="button"
                aria-label={backLabel}
                onClick={onBack}
                className="min-h-[44px] min-w-[44px] -ml-2 rounded inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[22px]">arrow_back</span>
              </button>
            )}
            <div className="w-8 h-8 rounded bg-primary text-on-primary font-headline text-label-sm font-bold flex items-center justify-center shrink-0">
              SSRL
            </div>
            <span
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
              data-design-text-token="title-md"
            >
              Invoice Studio
            </span>
          </div>

          <div className="hidden md:flex items-center justify-center">
            {renderStepNav('gap-gutter-sm lg:gap-gutter-md')}
          </div>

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
        </div>

        <div className="md:hidden">
          {renderStepNav('pt-gutter-sm pb-gutter-xs gap-gutter-xs')}
        </div>
      </div>
    </header>
  );
};
