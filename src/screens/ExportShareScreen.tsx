import React, { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { CompanySettings, InvoiceDraft } from '../types/invoice';
import {
  formatINR,
  formatInvoicePlainText,
  formatIsoToDisplay,
  getExportFilename,
  round2,
} from '../utils/format';
import {
  GeneratedInvoicePng,
  copyTextToClipboard,
  generateInvoicePng,
  triggerDownload,
} from '../utils/exportInvoice';

interface ExportShareScreenProps {
  draft: InvoiceDraft;
  companySettings: CompanySettings;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onMarkExported: (format: 'pdf' | 'png', filename: string, sizeLabel: string, dataUrl?: string) => void;
  onRequestClear: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const ExportShareScreen: React.FC<ExportShareScreenProps> = ({
  draft,
  companySettings,
  resolvedTheme,
  onOpenTheme,
  onBack,
  onMarkExported,
  onRequestClear,
  onNavigateStep,
}) => {
  const [format, setFormat] = useState<'pdf' | 'png'>(draft.lastExportFormat || 'pdf');
  const [generating, setGenerating] = useState(false);
  const [pngArtifact, setPngArtifact] = useState<GeneratedInvoicePng | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeFilename = getExportFilename(draft, format);
  const halfPct = round2(draft.gst.taxPercent / 2);
  const halfAmt = round2(draft.taxAmount / 2);

  const handleGenerate = async () => {
    setStatusMessage(null);
    setGenerating(true);
    try {
      if (format === 'png') {
        const result = await generateInvoicePng(draft, companySettings);
        setPngArtifact(result);
        onMarkExported('png', result.filename, result.sizeLabel, result.dataUrl);
        setStatusMessage({
          kind: 'success',
          text: `PNG generated (${result.sizeLabel}). Ready to share or download.`,
        });
      } else {
        onMarkExported('pdf', activeFilename, 'Print-ready A4');
        setStatusMessage({
          kind: 'success',
          text: 'PDF print view prepared. Select "Save as PDF" in the print dialog.',
        });
        window.print();
      }
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate file.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async () => {
    setStatusMessage(null);
    if (format === 'pdf') {
      onMarkExported('pdf', activeFilename, 'Print-ready A4');
      window.print();
      setStatusMessage({
        kind: 'success',
        text: 'Opened print dialog to save PDF.',
      });
      return;
    }

    try {
      const artifact = pngArtifact || (await generateInvoicePng(draft, companySettings));
      setPngArtifact(artifact);
      triggerDownload(artifact.dataUrl, artifact.filename);
      onMarkExported('png', artifact.filename, artifact.sizeLabel, artifact.dataUrl);
      setStatusMessage({
        kind: 'success',
        text: `Downloaded ${artifact.filename}.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not download PNG.',
      });
    }
  };

  const handleCopyText = async () => {
    const text = formatInvoicePlainText(draft, companySettings);
    const ok = await copyTextToClipboard(text);
    setStatusMessage(
      ok
        ? { kind: 'success', text: 'Invoice text copied to clipboard.' }
        : { kind: 'error', text: 'Could not copy invoice text.' }
    );
  };

  const handleShare = async () => {
    setStatusMessage(null);
    const text = formatInvoicePlainText(draft, companySettings);

    if (navigator.share) {
      try {
        if (format === 'png') {
          const artifact = pngArtifact || (await generateInvoicePng(draft, companySettings));
          setPngArtifact(artifact);
          const file = new File([artifact.blob], artifact.filename, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Invoice ${draft.invoiceNumber || ''}`.trim(),
              text,
              files: [file],
            });
            setStatusMessage({ kind: 'success', text: 'Shared via device share sheet.' });
            return;
          }
        }
        await navigator.share({
          title: `Invoice ${draft.invoiceNumber || ''}`.trim(),
          text,
        });
        setStatusMessage({ kind: 'success', text: 'Shared via device share sheet.' });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    const copied = await copyTextToClipboard(text);
    setStatusMessage(
      copied
        ? {
            kind: 'success',
            text: 'Device share sheet unavailable. Invoice text copied to clipboard.',
          }
        : {
            kind: 'error',
            text: 'Device share sheet unavailable. Please download or print instead.',
          }
    );
  };

  const handleLaunchApp = (channel: 'sms' | 'whatsapp' | 'gmail') => {
    const text = formatInvoicePlainText(draft, companySettings);
    const encoded = encodeURIComponent(text);
    if (channel === 'sms') {
      window.open(`sms:?body=${encoded}`, '_self');
    } else if (channel === 'whatsapp') {
      window.open(`https://wa.me/?text=${encoded}`, '_blank', 'noopener,noreferrer');
    } else {
      const subject = encodeURIComponent(
        `Invoice ${draft.invoiceNumber || ''} — ${draft.customerName || ''}`.trim()
      );
      window.open(`mailto:?subject=${subject}&body=${encoded}`, '_self');
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none print:max-w-none mx-auto">
      <AppHeader
        activeStep={4}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-5xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl flex flex-col gap-gutter-lg print:hidden">
        <h1
          className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
          data-design-text-token="headline-md"
        >
          Export and share
        </h1>

        {statusMessage && (
          <section
            role="status"
            className={
              statusMessage.kind === 'success'
                ? 'rounded-lg border border-success bg-light-success-container dark:bg-dark-success-container p-gutter-md flex items-center gap-gutter-sm text-light-on-success-container dark:text-dark-on-success-container'
                : 'rounded-lg border border-error bg-light-error-container dark:bg-dark-error-container p-gutter-md flex items-center gap-gutter-sm text-light-on-error-container dark:text-dark-on-error-container'
            }
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              {statusMessage.kind === 'success' ? 'check_circle' : 'error'}
            </span>
            <span className="font-body text-body-sm">{statusMessage.text}</span>
          </section>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          {/* Left column: format + generate + file card */}
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg md:gap-gutter-md">
            <div className="grid grid-cols-2 gap-gutter-md">
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={
                  format === 'pdf'
                    ? 'rounded-lg border-2 border-primary bg-light-primary-container dark:bg-dark-primary-container p-gutter-lg text-left flex flex-col gap-gutter-xs min-h-[88px]'
                    : 'rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg text-left flex flex-col gap-gutter-xs min-h-[88px]'
                }
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`font-title text-title-md ${
                      format === 'pdf'
                        ? 'text-light-on-primary-container dark:text-dark-on-primary-container'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                    data-design-text-token="title-md"
                  >
                    PDF
                  </span>
                  {format === 'pdf' && (
                    <span className="material-symbols-outlined text-[20px] text-light-on-primary-container dark:text-primary md:hidden">
                      check_circle
                    </span>
                  )}
                </div>
                <span
                  className={`font-body text-body-sm ${
                    format === 'pdf'
                      ? 'text-light-on-primary-container dark:text-dark-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                  data-design-text-token="body-sm"
                >
                  Print-ready A4
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('png')}
                className={
                  format === 'png'
                    ? 'rounded-lg border-2 border-primary bg-light-primary-container dark:bg-dark-primary-container p-gutter-lg text-left flex flex-col gap-gutter-xs min-h-[88px]'
                    : 'rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg text-left flex flex-col gap-gutter-xs min-h-[88px]'
                }
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`font-title text-title-md ${
                      format === 'png'
                        ? 'text-light-on-primary-container dark:text-dark-on-primary-container'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                    data-design-text-token="title-md"
                  >
                    PNG
                  </span>
                  <span
                    className={`material-symbols-outlined text-[20px] md:hidden ${
                      format === 'png'
                        ? 'text-light-on-primary-container dark:text-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {format === 'png' ? 'check_circle' : 'image'}
                  </span>
                </div>
                <span
                  className={`font-body text-body-sm ${
                    format === 'png'
                      ? 'text-light-on-primary-container dark:text-dark-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                  data-design-text-token="body-sm"
                >
                  Quick image share
                </span>
              </button>
            </div>

            <button
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-45"
            >
              <span data-design-text-token="label-lg">
                {generating ? 'Generating…' : 'Generate file'}
              </span>
            </button>

            {/* Generated File Card */}
            <section
              data-component-id="card-elevated"
              data-component-type="card"
              data-component-variant="elevated"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm flex items-center gap-gutter-md"
            >
              {pngArtifact && format === 'png' ? (
                <img
                  src={pngArtifact.dataUrl}
                  alt="Generated invoice thumbnail"
                  className="w-14 h-20 lg:w-16 lg:h-20 rounded border border-light-outline-variant dark:border-dark-outline-variant object-cover object-top shrink-0 bg-light-surface"
                />
              ) : (
                <div className="w-14 h-20 lg:w-16 lg:h-20 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container flex items-center justify-center shrink-0">
                  <span
                    className="material-symbols-outlined text-[24px] text-light-on-surface-variant"
                    aria-hidden="true"
                  >
                    description
                  </span>
                </div>
              )}
              <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                <span
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface break-words"
                  data-design-text-token="title-md"
                >
                  {activeFilename}
                </span>
                <span
                  className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
                  data-design-text-token="body-sm"
                >
                  {format === 'png' && pngArtifact
                    ? `${pngArtifact.sizeLabel} · Ready`
                    : format === 'pdf'
                    ? 'Print-ready A4 · Ready'
                    : 'Not generated yet'}
                </span>
              </div>
            </section>
          </div>

          {/* Right column: share actions */}
          <div className="lg:col-span-6 md:rounded-lg md:border md:border-light-outline-variant md:dark:border-dark-outline-variant md:bg-light-surface md:dark:bg-dark-surface md:p-gutter-lg lg:p-gutter-xl md:shadow-sm flex flex-col gap-gutter-lg md:gap-gutter-md">
            <button
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="button"
              onClick={handleShare}
              className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                share
              </span>
              <span data-design-text-token="label-lg">Share</span>
            </button>

            <div className="grid grid-cols-3 gap-gutter-sm">
              <button
                type="button"
                onClick={() => handleLaunchApp('sms')}
                className="min-h-[48px] px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="font-label text-label-md" data-design-text-token="label-md">
                  Message
                </span>
                <span
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  data-design-text-token="label-sm"
                >
                  best-effort
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleLaunchApp('whatsapp')}
                className="min-h-[48px] px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="font-label text-label-md" data-design-text-token="label-md">
                  WhatsApp
                </span>
                <span
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  data-design-text-token="label-sm"
                >
                  best-effort
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleLaunchApp('gmail')}
                className="min-h-[48px] px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="font-label text-label-md" data-design-text-token="label-md">
                  Gmail
                </span>
                <span
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  data-design-text-token="label-sm"
                >
                  best-effort
                </span>
              </button>
            </div>

            <button
              data-component-id="button-secondary"
              data-component-type="button"
              data-component-variant="secondary"
              type="button"
              onClick={handleDownload}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                download
              </span>
              <span data-design-text-token="label-lg">Download</span>
            </button>

            <button
              data-component-id="button-secondary"
              data-component-type="button"
              data-component-variant="secondary"
              type="button"
              onClick={handleCopyText}
              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                content_copy
              </span>
              <span data-design-text-token="label-lg">Copy invoice text</span>
            </button>

            <p
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center"
              data-design-text-token="body-sm"
            >
              If an attachment cannot be launched, download the file and use your system share sheet.
            </p>

            <div className="pt-gutter-md md:pt-0 border-t border-light-outline-variant dark:border-dark-outline-variant md:border-t-0 flex justify-center">
              <button
                type="button"
                onClick={onRequestClear}
                className="min-h-[44px] px-gutter-lg rounded text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                Finish and clear draft
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Print-only A4 Invoice sheet for browser print-to-PDF */}
      <article className="hidden print:flex relative overflow-hidden flex-col gap-gutter-lg bg-light-surface text-[#000000] p-2 w-full min-h-[250mm]">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
        >
          <img
            src="./icons/god_watermark.png"
            alt=""
            className="w-[60%] max-w-[60%] h-auto object-contain opacity-10"
          />
        </div>

        <div className="relative z-10 flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
          <div className="flex items-center gap-gutter-md min-w-0">
            <img
              src="./icons/ssrl_logo.webp"
              alt="SSRL Logo"
              className="h-12 w-auto object-contain shrink-0"
            />
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <h2 className="font-title text-title-md text-[#000000] whitespace-nowrap">
                {companySettings.companyName}
              </h2>
              <p className="font-body text-body-sm text-[#000000] whitespace-nowrap">
                {companySettings.address} · {companySettings.phone}
              </p>
            </div>
          </div>
          <div className="text-right flex flex-col gap-gutter-xs shrink-0">
            <span className="font-label text-label-sm text-[#000000] font-bold tracking-wider">
              INVOICE FOR TRIP STATEMENT
            </span>
            <span className="font-title text-title-md text-[#000000] tabular-nums">
              {draft.invoiceNumber || '-'}
            </span>
            <span className="font-body text-body-sm text-[#000000] tabular-nums">
              {formatIsoToDisplay(draft.invoiceDate)}
            </span>
          </div>
        </div>
        <div className="relative z-10 rounded border border-light-outline-variant bg-transparent p-gutter-md">
          <span className="font-label text-label-sm text-[#000000] block">
            Billed to
          </span>
          <span className="font-title text-title-md text-[#000000]">{draft.customerName || '-'}</span>
        </div>
        {draft.vehicles.map((veh) => {
          const vehSub = round2(veh.rows.reduce((s, r) => s + r.amount, 0));
          return (
            <div key={veh.id} className="relative z-10 flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md font-semibold text-[#000000]">
                Vehicle: {veh.vehicleNumber || '-'}
              </span>
              <div className="w-full overflow-visible rounded border border-light-outline-variant bg-transparent">
                <table className="w-full border-collapse text-left bg-transparent">
                  <thead className="bg-transparent border-b border-light-outline-variant">
                    <tr>
                      <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-[#000000]">S.No</th>
                      <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-[#000000]">Date</th>
                      <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-[#000000]">Particulars</th>
                      {draft.showTripColumn && (
                        <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-[#000000] text-right">
                          Trips
                        </th>
                      )}
                      <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-[#000000] text-right">
                        Rate
                      </th>
                      <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-[#000000] text-right">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant bg-transparent">
                    {veh.rows.map((row, ri) => (
                      <tr key={row.id} className="bg-transparent">
                        <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-[#000000] tabular-nums">
                          {ri + 1}
                        </td>
                        <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-[#000000] tabular-nums">
                          {row.dateDisplay}
                        </td>
                        <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-[#000000]">
                          {row.particulars || '-'}
                        </td>
                        {draft.showTripColumn && (
                          <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-[#000000] text-right tabular-nums">
                            {row.trips}
                          </td>
                        )}
                        <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-[#000000] text-right tabular-nums">
                          {formatINR(row.rate)}
                        </td>
                        <td className="py-gutter-sm px-gutter-md font-body text-body-sm text-[#000000] text-right tabular-nums">
                          {formatINR(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-transparent border-t border-light-outline-variant">
                    <tr>
                      <td
                        colSpan={draft.showTripColumn ? 5 : 4}
                        className="py-gutter-sm px-gutter-md font-label text-label-md text-[#000000] text-right"
                      >
                        Vehicle subtotal ({veh.vehicleNumber || '-'})
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-label text-label-md text-[#000000] text-right tabular-nums">
                        {formatINR(vehSub)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })}
        <div className="relative z-10 pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm font-body text-body-sm text-[#000000]">
          <div className="flex justify-between">
            <span>Total trips</span>
            <span className="tabular-nums font-medium">{draft.totalTrips}</span>
          </div>
          {draft.otherCharges.map((ch) =>
            ch.label.trim() || ch.amount > 0 ? (
              <div key={ch.id} className="flex justify-between">
                <span>{ch.label || 'Other charge'}</span>
                <span className="tabular-nums font-medium">{formatINR(ch.amount)}</span>
              </div>
            ) : null
          )}
          {draft.addGst && (
            <>
              <div className="flex justify-between">
                <span>CGST ({halfPct}%)</span>
                <span className="tabular-nums font-medium">{formatINR(halfAmt)}</span>
              </div>
              <div className="flex justify-between">
                <span>SGST ({halfPct}%)</span>
                <span className="tabular-nums font-medium">{formatINR(halfAmt)}</span>
              </div>
            </>
          )}
          <div className="pt-gutter-sm border-t border-light-outline-variant flex justify-between">
            <span className="font-title text-title-md text-[#000000]">Total</span>
            <span className="font-headline text-headline-md text-[#000000] tabular-nums">
              {formatINR(draft.total)}
            </span>
          </div>
        </div>
      </article>
    </div>
  );
};
