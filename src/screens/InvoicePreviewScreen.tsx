import React from 'react';
import { AppHeader } from '../components/AppHeader';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { CompanySettings, InvoiceDraft } from '../types/invoice';
import { formatINR, formatIsoToDisplay, round2 } from '../utils/format';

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
  const halfPct = round2(draft.gst.taxPercent / 2);
  const halfAmt = round2(draft.taxAmount / 2);

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none print:max-w-none mx-auto">
      <AppHeader
        activeStep={3}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-5xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-4xl print:max-w-none mx-auto px-page-margin md:px-gutter-xl print:px-0 py-gutter-lg md:py-gutter-xl print:py-0 pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md flex-wrap print:hidden">
          <h1
            className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
            data-design-text-token="headline-md"
          >
            Invoice preview
          </h1>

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
        <section className="md:hidden rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-sm shadow-sm flex items-center justify-between gap-gutter-md flex-wrap print:hidden">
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

        {/* White Printed-Style Invoice Card */}
        <article
          id="printable-invoice"
          className="relative overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface text-[#000000] p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg print:border-0 print:shadow-none print:rounded-none print:p-2 print:w-full print:min-h-[250mm]"
        >
          {/* Centered Watermark (invoice preview & print/PDF only, behind all content) */}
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

          <div className="relative z-10 flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant print:gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm md:gap-gutter-md min-w-0">
              <img
                src="./icons/ssrl_logo.webp"
                alt="SSRL Logo"
                className="h-12 md:h-14 print:h-12 w-auto object-contain shrink-0"
              />
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <h2
                  className="font-title text-title-md md:text-title-lg print:text-title-md text-[#000000] print:whitespace-nowrap"
                  data-design-text-token="title-md"
                >
                  {companySettings.companyName}
                </h2>
                <p
                  className="font-body text-body-sm text-[#000000] print:whitespace-nowrap"
                  data-design-text-token="body-sm"
                >
                  {companySettings.address}
                  <span className="hidden md:inline print:inline"> · {companySettings.phone}</span>
                </p>
                <p
                  className="md:hidden print:hidden font-body text-body-sm text-[#000000] tabular-nums"
                  data-design-text-token="body-sm"
                >
                  {companySettings.phone}
                </p>
              </div>
            </div>
            <div className="text-right flex flex-col gap-gutter-xs shrink-0">
              <span
                className="font-label text-label-sm text-[#000000] font-bold tracking-wider"
                data-design-text-token="label-sm"
              >
                INVOICE FOR TRIP STATEMENT
              </span>
              <span
                className="font-title text-title-md text-[#000000] tabular-nums"
                data-design-text-token="title-md"
              >
                {draft.invoiceNumber || '-'}
              </span>
              <span
                className="font-body text-body-sm text-[#000000] tabular-nums"
                data-design-text-token="body-sm"
              >
                {formatIsoToDisplay(draft.invoiceDate)}
              </span>
            </div>
          </div>

          <div className="relative z-10 rounded border border-light-outline-variant bg-transparent p-gutter-md">
            <span
              className="font-label text-label-sm text-[#000000] block mb-gutter-xs"
              data-design-text-token="label-sm"
            >
              Billed to
            </span>
            <span
              className="font-title text-title-md text-[#000000]"
              data-design-text-token="title-md"
            >
              {draft.customerName || '-'}
            </span>
          </div>

          {/* Vehicle Tables */}
          {draft.vehicles.map((veh) => {
            const vehSubtotal = round2(veh.rows.reduce((sum, r) => sum + r.amount, 0));
            return (
              <div key={veh.id} className="relative z-10 flex flex-col gap-gutter-sm">
                <span
                  className="font-label text-label-md text-[#000000] font-semibold"
                  data-design-text-token="label-md"
                >
                  Vehicle: {veh.vehicleNumber || '-'}
                </span>
                <div
                  data-component-id="table-standard"
                  data-component-type="table"
                  data-component-variant="standard"
                  className="w-full overflow-x-auto print:overflow-visible rounded border border-light-outline-variant bg-transparent"
                >
                  <table className="w-full min-w-[460px] md:min-w-0 print:min-w-0 border-collapse text-left bg-transparent">
                    <thead className="bg-transparent border-b border-light-outline-variant">
                      <tr>
                        <th
                          scope="col"
                          className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-sm text-[#000000]"
                        >
                          S.No
                        </th>
                        <th
                          scope="col"
                          className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-sm text-[#000000]"
                        >
                          Date
                        </th>
                        <th
                          scope="col"
                          className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-sm text-[#000000]"
                        >
                          Particulars
                        </th>
                        {draft.showTripColumn && (
                          <th
                            scope="col"
                            className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-sm text-[#000000] text-right"
                          >
                            Trips
                          </th>
                        )}
                        <th
                          scope="col"
                          className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-sm text-[#000000] text-right"
                        >
                          Rate
                        </th>
                        <th
                          scope="col"
                          className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-sm text-[#000000] text-right"
                        >
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant bg-transparent">
                      {veh.rows.map((row, ri) => (
                        <tr key={row.id} className="bg-transparent">
                          <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-body text-body-sm text-[#000000] tabular-nums">
                            {ri + 1}
                          </td>
                          <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-body text-body-sm text-[#000000] tabular-nums">
                            {row.dateDisplay}
                          </td>
                          <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-body text-body-sm text-[#000000]">
                            {row.particulars || '-'}
                          </td>
                          {draft.showTripColumn && (
                            <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-body text-body-sm text-[#000000] text-right tabular-nums">
                              {row.trips}
                            </td>
                          )}
                          <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-body text-body-sm text-[#000000] text-right tabular-nums">
                            {formatINR(row.rate)}
                          </td>
                          <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-body text-body-sm text-[#000000] text-right tabular-nums">
                            {formatINR(row.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-transparent border-t border-light-outline-variant">
                      <tr>
                        <td
                          colSpan={draft.showTripColumn ? 5 : 4}
                          className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-md text-[#000000] text-right"
                        >
                          Vehicle subtotal ({veh.vehicleNumber || '-'})
                        </td>
                        <td className="py-gutter-sm px-gutter-sm md:px-gutter-md font-label text-label-md text-[#000000] text-right tabular-nums">
                          {formatINR(vehSubtotal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })}

          {/* Summary Block */}
          <div className="relative z-10 pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm font-body text-body-sm text-[#000000]">
            <div className="flex items-center justify-between">
              <span className="text-[#000000]">Total trips</span>
              <span className="tabular-nums font-medium text-[#000000]">{draft.totalTrips}</span>
            </div>
            {draft.otherCharges.map((ch) =>
              ch.label.trim() || ch.amount > 0 ? (
                <div key={ch.id} className="flex items-center justify-between">
                  <span className="text-[#000000]">
                    {ch.label || 'Other charge'}
                  </span>
                  <span className="tabular-nums font-medium text-[#000000]">{formatINR(ch.amount)}</span>
                </div>
              ) : null
            )}
            {draft.addGst && (
              <>
                {(draft.gst.supplierGstin || draft.gst.customerGstin || draft.gst.sacHsn) && (
                  <div className="flex flex-wrap gap-x-gutter-md gap-y-gutter-xs text-[#000000] pt-gutter-xs">
                    {draft.gst.supplierGstin && (
                      <span>Supplier GSTIN: {draft.gst.supplierGstin}</span>
                    )}
                    {draft.gst.customerGstin && (
                      <span>Customer GSTIN: {draft.gst.customerGstin}</span>
                    )}
                    {draft.gst.sacHsn && <span>SAC/HSN: {draft.gst.sacHsn}</span>}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#000000]">
                    CGST ({halfPct}%)
                  </span>
                  <span className="tabular-nums font-medium text-[#000000]">{formatINR(halfAmt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#000000]">
                    SGST ({halfPct}%)
                  </span>
                  <span className="tabular-nums font-medium text-[#000000]">{formatINR(halfAmt)}</span>
                </div>
              </>
            )}
            <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
              <span className="font-title text-title-md text-[#000000]">
                Total
              </span>
              <span className="font-headline text-headline-md text-[#000000] tabular-nums">
                {formatINR(draft.total)}
              </span>
            </div>
          </div>
        </article>

        {/* Tablet/Desktop Action Buttons */}
        <div className="hidden md:flex items-center justify-between gap-gutter-md print:hidden">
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
      <div className="md:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant p-page-margin print:hidden">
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
