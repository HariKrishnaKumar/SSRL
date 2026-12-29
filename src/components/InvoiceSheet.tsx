import React from 'react';
import {
  CompanySettings,
  FIXED_FROM_LOCATION,
  InvoiceDraft,
} from '../types/invoice';
import { formatINR, formatIsoToDisplay, round2 } from '../utils/format';

interface InvoiceSheetProps {
  draft: InvoiceDraft;
  companySettings: CompanySettings;
  id?: string;
  /** Compact padding/sizing for the side-by-side live preview on desktop Verify & Edit */
  compact?: boolean;
  /** Print-only visibility class wrapper */
  className?: string;
}

export const InvoiceSheet: React.FC<InvoiceSheetProps> = ({
  draft,
  companySettings,
  id,
  compact = false,
  className = '',
}) => {
  const halfPct = round2(draft.gst.taxPercent / 2);
  const halfAmt = round2(draft.taxAmount / 2);
  const primaryVehicle = draft.vehicles[0]?.vehicleNumber || '-';

  const upper = (value?: string) => {
    const t = (value || '').trim();
    if (!t) return '-';
    return t.toLowerCase() === 'nil' ? 'nil' : t.toUpperCase();
  };

  const fieldCell = (label: string, value?: string) => (
    <div className="flex flex-col gap-0.5 min-w-0">
      <span className="font-label text-label-sm text-[#000000]">{label}</span>
      <span className="font-body text-body-sm font-medium text-[#000000] break-words">
        {upper(value)}
      </span>
    </div>
  );

  return (
    <article
      id={id}
      className={`relative overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface text-[#000000] ${
        compact ? 'p-gutter-lg gap-gutter-md' : 'p-gutter-md md:p-gutter-xl gap-gutter-md md:gap-gutter-lg'
      } shadow-sm flex flex-col print:border-0 print:shadow-none print:rounded-none print:p-2 print:w-full print:min-h-[250mm] ${className}`}
    >
      {/* Centered Watermark (shows through every transparent box) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
      >
        <img
          src="./icons/god_watermark.png"
          alt=""
          width={600}
          height={600}
          loading="lazy"
          decoding="async"
          className="w-[60%] max-w-[60%] aspect-square h-auto object-contain opacity-10"
        />
      </div>

      {/* Header: stacked cleanly on mobile so nothing overlaps, side-by-side on tablet/desktop/print */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-start md:justify-between gap-gutter-sm md:gap-gutter-md pb-gutter-md border-b border-light-outline-variant print:flex-row print:items-start print:justify-between print:gap-gutter-sm">
        <div className="flex items-start gap-gutter-sm md:gap-gutter-md min-w-0 flex-1">
          <img
            src="./icons/ssrl_logo.webp"
            alt="SSRL Logo"
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
            className={`${
              compact ? 'h-11 w-11' : 'h-11 w-11 md:h-16 md:w-16 print:h-14 print:w-14'
            } aspect-square object-contain shrink-0 mt-0.5`}
          />
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2
              className={`font-title ${
                compact
                  ? 'text-title-md'
                  : 'text-[14px] md:text-title-lg print:text-title-md'
              } font-bold text-[#000000] leading-tight break-words`}
            >
              {companySettings.companyName}
            </h2>
            <p className="font-label text-[10px] md:text-label-sm font-semibold text-[#000000] leading-tight break-words">
              {companySettings.subtitle}
            </p>
            <p className="font-body text-[11px] leading-snug text-[#000000] break-words">
              {companySettings.address}
            </p>
            <p className="font-body text-[11px] leading-snug text-[#000000] break-words">
              {companySettings.serviceLine}
            </p>
            <p className="font-body text-body-sm font-medium text-[#000000] tabular-nums">
              Mobile: {companySettings.phone}
            </p>
          </div>
        </div>

        <div className="flex flex-row items-center justify-between flex-wrap gap-x-gutter-sm gap-y-0.5 pt-gutter-xs border-t border-light-outline-variant/60 md:border-t-0 md:pt-0 md:flex-col md:items-end md:text-right md:gap-gutter-xs md:shrink-0 print:border-t-0 print:pt-0 print:flex-col print:items-end print:text-right print:shrink-0">
          <span
            className={`font-label ${
              compact ? 'text-[10px]' : 'text-[11px] md:text-label-sm'
            } text-[#000000] font-bold tracking-wider`}
          >
            INVOICE FOR TRIP STATEMENT
          </span>
          <div className="flex items-center gap-gutter-sm md:flex-col md:items-end md:gap-gutter-xs print:flex-col print:items-end print:gap-gutter-xs">
            <span
              className={`font-title ${
                compact ? 'text-body-md font-semibold' : 'text-[13px] md:text-title-md'
              } text-[#000000] tabular-nums`}
            >
              {draft.invoiceNumber || '-'}
            </span>
            <span className="font-body text-[12px] md:text-body-sm text-[#000000] tabular-nums">
              {formatIsoToDisplay(draft.invoiceDate)}
            </span>
          </div>
        </div>
      </div>

      {/* Party and Owner Details Box (replaces old Billed to box, transparent so watermark shows through) */}
      <div className="relative z-10 rounded border border-light-outline-variant bg-transparent p-gutter-sm md:p-gutter-md flex flex-col gap-gutter-md">
        {/* Card 1 fields: Trip details */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
          {fieldCell('Vehicle / Lorry No.', primaryVehicle)}
          {fieldCell('Date', formatIsoToDisplay(draft.invoiceDate))}
          {fieldCell('From', FIXED_FROM_LOCATION)}
          {fieldCell('To', draft.toLocation)}
          <div className="col-span-2 sm:col-span-2">
            {fieldCell('Party Name', draft.customerName)}
          </div>
        </div>

        {/* Card 2 fields: Owner and driver — 3 columns grouped vertically */}
        <div className="pt-gutter-sm border-t border-light-outline-variant grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
          <div className="flex flex-col gap-gutter-sm">
            {fieldCell('Owner Name', draft.ownerName)}
            {fieldCell('Owner Number', draft.ownerNumber)}
          </div>
          <div className="flex flex-col gap-gutter-sm">
            {fieldCell('Driver Name', draft.driverName)}
            {fieldCell('Driver Number', draft.driverNumber)}
          </div>
          <div className="flex flex-col gap-gutter-sm">
            {draft.totalWeightEnabled &&
              fieldCell('Total Weight', draft.totalWeight?.trim() ? draft.totalWeight : 'nil')}
            {fieldCell(
              'Total Weight per Ton',
              draft.weightPerTon?.trim() ? draft.weightPerTon : 'nil'
            )}
          </div>
        </div>
      </div>

      {/* Trip Table(s) */}
      {draft.vehicles.map((veh) => {
        const vehSubtotal = round2(veh.rows.reduce((sum, r) => sum + r.amount, 0));
        return (
          <div key={veh.id} className="relative z-10 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-[#000000] font-semibold break-words">
              Vehicle: {veh.vehicleNumber ? veh.vehicleNumber.toUpperCase() : '-'}
            </span>
            <div className="w-full overflow-x-auto print:overflow-visible rounded border border-light-outline-variant bg-transparent">
              <table className="w-full min-w-0 border-collapse text-left bg-transparent">
                <thead className="bg-transparent border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] whitespace-nowrap"
                    >
                      S.No
                    </th>
                    <th
                      scope="col"
                      className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] whitespace-nowrap"
                    >
                      Date
                    </th>
                    <th
                      scope="col"
                      className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000]"
                    >
                      Particulars
                    </th>
                    {draft.showTripColumn && (
                      <th
                        scope="col"
                        className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] text-right whitespace-nowrap"
                      >
                        Trips
                      </th>
                    )}
                    <th
                      scope="col"
                      className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] text-right whitespace-nowrap"
                    >
                      Rate
                    </th>
                    <th
                      scope="col"
                      className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] text-right whitespace-nowrap"
                    >
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant bg-transparent">
                  {veh.rows.map((row, ri) => (
                    <tr key={row.id} className="bg-transparent">
                      <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-body text-[10px] md:text-body-sm text-[#000000] tabular-nums whitespace-nowrap align-top">
                        {ri + 1}
                      </td>
                      <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-body text-[10px] md:text-body-sm text-[#000000] tabular-nums whitespace-nowrap align-top">
                        {row.dateDisplay}
                      </td>
                      <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-body text-[10px] md:text-body-sm text-[#000000] break-words align-top">
                        {row.particulars?.trim() ? row.particulars.toUpperCase() : '-'}
                      </td>
                      {draft.showTripColumn && (
                        <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-body text-[10px] md:text-body-sm text-[#000000] text-right tabular-nums whitespace-nowrap align-top">
                          {row.trips}
                        </td>
                      )}
                      <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-body text-[10px] md:text-body-sm text-[#000000] text-right tabular-nums whitespace-nowrap align-top">
                        {formatINR(row.rate)}
                      </td>
                      <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-body text-[10px] md:text-body-sm text-[#000000] text-right tabular-nums whitespace-nowrap align-top">
                        {formatINR(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-transparent border-t border-light-outline-variant">
                  <tr>
                    <td
                      colSpan={draft.showTripColumn ? 5 : 4}
                      className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] text-right"
                    >
                      Vehicle subtotal ({veh.vehicleNumber || '-'})
                    </td>
                    <td className="py-1.5 px-1 md:py-gutter-xs md:px-gutter-sm font-label text-[10px] md:text-label-sm text-[#000000] text-right tabular-nums whitespace-nowrap">
                      {formatINR(vehSubtotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })}

      {/* Optional GST / Other charges note */}
      {(draft.otherCharges.some((c) => c.label.trim() || c.amount > 0) || draft.addGst) && (
        <div className="relative z-10 flex flex-col gap-gutter-xs font-body text-body-sm text-[#000000]">
          {draft.otherCharges.map((ch) =>
            ch.label.trim() || ch.amount > 0 ? (
              <div key={ch.id} className="flex items-center justify-between">
                <span>{ch.label || 'Other charge'}</span>
                <span className="tabular-nums font-medium">{formatINR(ch.amount)}</span>
              </div>
            ) : null
          )}
          {draft.addGst && (
            <>
              {(draft.gst.supplierGstin || draft.gst.customerGstin || draft.gst.sacHsn) && (
                <div className="flex flex-wrap gap-x-gutter-md gap-y-gutter-xs text-[11px]">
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
                <span>CGST ({halfPct}%)</span>
                <span className="tabular-nums font-medium">{formatINR(halfAmt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>SGST ({halfPct}%)</span>
                <span className="tabular-nums font-medium">{formatINR(halfAmt)}</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Totals Block */}
      <div className="relative z-10 pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-xs font-body text-body-sm text-[#000000]">
        <div className="flex items-center justify-between">
          <span>Total Trips</span>
          <span className="tabular-nums font-medium">{draft.totalTrips}</span>
        </div>

        <div className="flex items-center justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums font-medium">{formatINR(draft.subtotal)}</span>
        </div>

        {draft.haltingEnabled && (
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="break-words">{draft.haltingDescription?.trim() ? draft.haltingDescription.trim().toUpperCase() : ''}</span>
            <span className="tabular-nums font-medium whitespace-nowrap">
              + {formatINR(draft.haltingAmount)}
            </span>
          </div>
        )}

        {draft.advanceEnabled && (
          <div className="flex items-center justify-between">
            <span>Advance</span>
            <span className="tabular-nums font-medium">- {formatINR(draft.advance)}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="font-medium">Balance</span>
          <span className="tabular-nums font-semibold">{formatINR(draft.balance)}</span>
        </div>

        <div className="flex items-center justify-between">
          <span>Commission</span>
          <span className="tabular-nums font-medium">- {formatINR(draft.commission)}</span>
        </div>

        {draft.mamulEnabled && (
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="break-words">
              Mamul{draft.mamulNote?.trim() ? ` (${draft.mamulNote.trim().toUpperCase()})` : ''}
            </span>
            <span className="tabular-nums font-medium whitespace-nowrap">
              - {formatINR(draft.mamulAmount)}
            </span>
          </div>
        )}

        <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
          <span className="font-title text-title-md text-[#000000]">Total</span>
          <span className="font-headline text-headline-md text-[#000000] tabular-nums">
            {formatINR(draft.total)}
          </span>
        </div>

        {draft.officeAdvance > 0 && (
          <div className="pt-gutter-xs flex items-center justify-between text-body-sm">
            <span className="font-semibold">Note: OFFICE ADVANCE</span>
            <span className="tabular-nums font-medium">{formatINR(draft.officeAdvance)}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="relative z-10 pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-md text-[#000000]">
        <p className="text-center font-bold italic text-body-md text-[#000000]">
          We are Specialist in : Vegetable Express
        </p>

        <div className="flex items-end justify-between pt-gutter-sm text-body-sm font-semibold text-[#000000]">
          <span>Thanking</span>
          <span>For S.S.S.R.L.</span>
        </div>

        <div className="rounded border border-light-outline-variant bg-transparent p-gutter-sm text-[11px] leading-snug text-[#000000]">
          <span className="font-semibold">N.B.</span> Goods Carriers Owner&apos;s risk only. The Carriers and Suppliers are not responsible for any leakages, breakages and damages
        </div>
      </footer>
    </article>
  );
};
