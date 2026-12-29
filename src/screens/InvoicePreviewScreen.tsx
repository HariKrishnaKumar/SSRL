import React, { useEffect, useRef, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { InvoiceSheet } from '../components/InvoiceSheet';
import { CompanySettings, InvoiceDraft } from '../types/invoice';

interface InvoicePreviewScreenProps {
  draft: InvoiceDraft;
  companySettings: CompanySettings;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onToggleTripColumn: (next: boolean) => void;
  onToggleGst: (next: boolean) => void;
  onContinueToExport: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const InvoicePreviewScreen: React.FC<InvoicePreviewScreenProps> = ({
  draft,
  companySettings,
  resolvedTheme,
  onOpenTheme,
  onBack,
  onToggleTripColumn,
  onToggleGst,
  onContinueToExport,
  onNavigateStep,
}) => {
  // Display-only zoom state (never saved to draft, never affects print or PDF)
  const [zoom, setZoom] = useState(1);
  const [baseSize, setBaseSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sheetMeasureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sheetMeasureRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setBaseSize({ w: el.offsetWidth, h: el.offsetHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [draft, companySettings]);

  useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    if (zoom > 1 && scroller.scrollWidth > scroller.clientWidth) {
      scroller.scrollLeft = Math.round((scroller.scrollWidth - scroller.clientWidth) / 2);
    } else {
      scroller.scrollLeft = 0;
    }
  }, [zoom, baseSize.w]);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(2.2, Math.round((prev + 0.15) * 100) / 100));
  };

  const handleZoomReset = () => setZoom(1);
  const zoomPercent = Math.round(zoom * 100);

  return (
    <div className="min-h-screen flex flex-col max-w-full md:max-w-none print:max-w-none mx-auto">
      <AppHeader
        activeStep={3}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back"
        onOpenTheme={onOpenTheme}
        onZoomIn={handleZoomIn}
        zoomPercent={zoomPercent}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-5xl"
      />

      <main className="ssrl-invoice-preview-main flex-1 w-full print:max-w-none mx-auto py-gutter-lg md:py-gutter-xl print:py-0 pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        <div className="ssrl-zoom-area w-full md:max-w-3xl lg:max-w-4xl mx-auto px-page-margin md:px-gutter-xl flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md flex-wrap print:hidden">
          <div className="flex items-center gap-gutter-sm">
            <h1
              className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
              data-design-text-token="headline-md"
            >
              Invoice preview
            </h1>
            {zoom > 1 && (
              <button
                type="button"
                onClick={handleZoomReset}
                title="Reset zoom to 100%"
                className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                {zoomPercent}% · Reset
              </button>
            )}
          </div>

          {/* Tablet/Desktop toggles */}
          <div className="hidden md:flex items-center gap-gutter-lg">
            <ToggleSwitch
              checked={draft.showTripColumn}
              onChange={onToggleTripColumn}
              label="Show Trip column"
            />
            <ToggleSwitch
              checked={draft.addGst}
              onChange={onToggleGst}
              label="Add GST"
            />
          </div>
        </div>

        {/* Mobile Toggle Bar */}
        <div className="ssrl-zoom-area w-full px-page-margin md:hidden print:hidden">
          <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-xs shadow-sm flex items-center justify-between gap-gutter-sm flex-wrap">
            <ToggleSwitch
              checked={draft.showTripColumn}
              onChange={onToggleTripColumn}
              label="Show Trip column"
            />
            <ToggleSwitch
              checked={draft.addGst}
              onChange={onToggleGst}
              label="Add GST"
            />
          </section>
        </div>

        {/* Full-width Centered Zoom Wrapper — grows into desktop margins before scrolling, print stays 100% */}
        <div
          ref={scrollContainerRef}
          className="w-full overflow-x-auto overflow-y-visible px-page-margin md:px-gutter-xl print:px-0 print:overflow-visible"
        >
          <div
            className="mx-auto print:!w-full print:!h-auto print:!max-w-none"
            style={
              zoom > 1 && baseSize.w > 0
                ? {
                    width: `${Math.ceil(baseSize.w * zoom)}px`,
                    height: baseSize.h > 0 ? `${Math.ceil(baseSize.h * zoom)}px` : undefined,
                  }
                : undefined
            }
          >
            <div
              ref={sheetMeasureRef}
              className={`origin-top-left print:!transform-none print:!w-full print:!max-w-none ${
                zoom === 1 ? 'w-full md:max-w-3xl lg:max-w-[832px] mx-auto' : ''
              }`}
              style={
                zoom > 1 && baseSize.w > 0
                  ? {
                      transform: `scale(${zoom})`,
                      width: `${baseSize.w}px`,
                    }
                  : undefined
              }
            >
              <InvoiceSheet
                id="printable-invoice"
                draft={draft}
                companySettings={companySettings}
              />
            </div>
          </div>
        </div>

        {/* Tablet/Desktop Action Buttons */}
        <div className="ssrl-zoom-area hidden md:flex w-full md:max-w-3xl lg:max-w-4xl mx-auto px-page-margin md:px-gutter-xl items-center justify-between gap-gutter-md print:hidden">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onContinueToExport}
            className="min-h-[44px] px-gutter-xl rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change"
          >
            Approve and continue to export
          </button>
        </div>
      </main>

      {/* Mobile sticky footer */}
      <div className="ssrl-safe-bottom md:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant p-page-margin print:hidden">
        <button
          data-component-id="button-primary"
          data-component-type="button"
          data-component-variant="primary"
          type="button"
          onClick={onContinueToExport}
          className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
        >
          <span data-design-text-token="label-lg">Approve and continue to export</span>
        </button>
      </div>
    </div>
  );
};
