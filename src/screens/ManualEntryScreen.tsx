import React, { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ToggleSwitch } from '../components/ToggleSwitch';
import {
  InvoiceDraft,
  createEmptyRow,
  createEmptyVehicle,
  uid,
} from '../types/invoice';
import {
  formatINR,
  formatIsoToDisplay,
  isTodayIso,
  parseDisplayDateToIso,
  round2,
  validateDraft,
} from '../utils/format';

interface ManualEntryScreenProps {
  draft: InvoiceDraft;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onChangeDraft: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onReview: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const ManualEntryScreen: React.FC<ManualEntryScreenProps> = ({
  draft,
  resolvedTheme,
  onOpenTheme,
  onBack,
  onChangeDraft,
  onReview,
  onNavigateStep,
}) => {
  const [editingDate, setEditingDate] = useState(false);
  const [dateInput, setDateInput] = useState(formatIsoToDisplay(draft.invoiceDate));
  const [dateError, setDateError] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const issues = validateDraft(draft);
  const errors = issues.filter((i) => i.severity === 'error');

  const getFieldError = (fieldKey: string) =>
    showErrors ? errors.find((e) => e.field === fieldKey)?.message : undefined;

  const handleSaveDate = () => {
    const iso = parseDisplayDateToIso(dateInput);
    if (!iso) {
      setDateError('Use DD/MM/YYYY format (e.g. 26/12/2026).');
      return;
    }
    setDateError('');
    onChangeDraft((prev) => ({ ...prev, invoiceDate: iso }));
    setEditingDate(false);
  };

  const handleReviewClick = () => {
    if (errors.length > 0) {
      setShowErrors(true);
      return;
    }
    onReview();
  };

  const halfPct = round2(draft.gst.taxPercent / 2);

  const invoiceDateLabel = isTodayIso(draft.invoiceDate)
    ? `Today · ${formatIsoToDisplay(draft.invoiceDate)}`
    : formatIsoToDisplay(draft.invoiceDate);

  const gstCard = draft.addGst ? (
    <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
      <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
        GST details
      </h2>
      <input
        type="text"
        value={draft.gst.supplierGstin}
        onChange={(e) =>
          onChangeDraft((prev) => ({
            ...prev,
            gst: { ...prev.gst, supplierGstin: e.target.value },
          }))
        }
        aria-label="Supplier GSTIN"
        placeholder="Supplier GSTIN"
        className="min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface px-gutter-md font-body text-body-sm focus:border-primary focus:ring-1 focus:ring-primary"
      />
      <input
        type="text"
        value={draft.gst.customerGstin}
        onChange={(e) =>
          onChangeDraft((prev) => ({
            ...prev,
            gst: { ...prev.gst, customerGstin: e.target.value },
          }))
        }
        aria-label="Customer GSTIN"
        placeholder="Customer GSTIN"
        className="min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface px-gutter-md font-body text-body-sm focus:border-primary focus:ring-1 focus:ring-primary"
      />
      <div className="grid grid-cols-2 gap-gutter-sm">
        <input
          type="text"
          value={draft.gst.sacHsn}
          onChange={(e) =>
            onChangeDraft((prev) => ({
              ...prev,
              gst: { ...prev.gst, sacHsn: e.target.value },
            }))
          }
          aria-label="SAC/HSN"
          placeholder="SAC/HSN"
          className="min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface px-gutter-md font-body text-body-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
        />
        <input
          type="text"
          inputMode="decimal"
          value={draft.gst.taxPercentInput}
          onChange={(e) =>
            onChangeDraft((prev) => ({
              ...prev,
              gst: { ...prev.gst, taxPercentInput: e.target.value },
            }))
          }
          aria-label="Tax rate %"
          placeholder="Tax rate %"
          className={`min-h-[44px] rounded border ${
            getFieldError('gst.taxPercent')
              ? 'border-2 border-error'
              : 'border-light-outline-variant dark:border-dark-outline-variant'
          } bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface px-gutter-md font-body text-body-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary`}
        />
      </div>
      {getFieldError('gst.taxPercent') && (
        <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
          {getFieldError('gst.taxPercent')}
        </span>
      )}
      <div className="flex justify-between font-body text-body-sm pt-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <span>
          CGST ({halfPct}%) + SGST ({halfPct}%)
        </span>
        <span className="tabular-nums font-medium text-light-on-surface dark:text-dark-on-surface">
          {formatINR(draft.taxAmount)}
        </span>
      </div>
    </section>
  ) : null;

  const otherChargesSection = (
    <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between">
        <span
          className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          data-design-text-token="label-md"
        >
          Other charges
        </span>
        <button
          type="button"
          onClick={() =>
            onChangeDraft((prev) => ({
              ...prev,
              otherCharges: [
                ...prev.otherCharges,
                { id: uid('chg'), label: '', amount: 0, amountInput: '' },
              ],
            }))
          }
          className="min-h-[36px] px-gutter-sm rounded text-light-on-primary-container dark:text-primary font-label text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
        >
          + Add charge
        </button>
      </div>
      {draft.otherCharges.map((ch) => (
        <div key={ch.id} className="grid grid-cols-12 gap-gutter-xs items-center">
          <input
            type="text"
            value={ch.label}
            placeholder="Charge description"
            aria-label="Charge description"
            onChange={(e) =>
              onChangeDraft((prev) => ({
                ...prev,
                otherCharges: prev.otherCharges.map((c) =>
                  c.id === ch.id ? { ...c, label: e.target.value } : c
                ),
              }))
            }
            className="col-span-6 min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <input
            type="text"
            inputMode="decimal"
            value={ch.amountInput}
            placeholder="₹0"
            aria-label="Charge amount"
            onChange={(e) =>
              onChangeDraft((prev) => ({
                ...prev,
                otherCharges: prev.otherCharges.map((c) =>
                  c.id === ch.id ? { ...c, amountInput: e.target.value } : c
                ),
              }))
            }
            className="col-span-4 min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums text-right px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <div className="col-span-2 flex justify-end">
            <button
              type="button"
              aria-label="Delete charge"
              onClick={() =>
                onChangeDraft((prev) => ({
                  ...prev,
                  otherCharges: prev.otherCharges.filter((c) => c.id !== ch.id),
                }))
              }
              className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
            >
              <span className="material-symbols-outlined text-[20px]">delete</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  const summaryCard = (includeCta: boolean, includeOtherChargesEditor: boolean) => (
    <section
      data-component-id="card-elevated"
      data-component-type="card"
      data-component-variant="elevated"
      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
    >
      <h2
        className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
        data-design-text-token="title-md"
      >
        Summary
      </h2>
      <div className="flex flex-col gap-gutter-sm font-body text-body-md">
        <div className="flex items-center justify-between">
          <span
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            data-design-text-token="body-md"
          >
            Total trips
          </span>
          <span
            className="text-light-on-surface dark:text-dark-on-surface tabular-nums font-medium"
            data-design-text-token="body-md"
          >
            {draft.totalTrips}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            data-design-text-token="body-md"
          >
            Subtotal
          </span>
          <span
            className="text-light-on-surface dark:text-dark-on-surface tabular-nums font-medium"
            data-design-text-token="body-md"
          >
            {formatINR(draft.subtotal)}
          </span>
        </div>
        {!includeOtherChargesEditor &&
          draft.otherCharges.map((ch) =>
            ch.label.trim() || ch.amount > 0 ? (
              <div key={ch.id} className="flex items-center justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {ch.label || 'Other charge'}
                </span>
                <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums font-medium">
                  {formatINR(ch.amount)}
                </span>
              </div>
            ) : null
          )}
        {includeOtherChargesEditor && draft.otherChargesTotal > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Other charges
            </span>
            <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums font-medium">
              {formatINR(draft.otherChargesTotal)}
            </span>
          </div>
        )}
        {draft.addGst && (
          <div className="flex items-center justify-between">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              GST ({draft.gst.taxPercent}%)
            </span>
            <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums font-medium">
              {formatINR(draft.taxAmount)}
            </span>
          </div>
        )}
      </div>

      {includeOtherChargesEditor && otherChargesSection}

      <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
        <span
          className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
          data-design-text-token="title-md"
        >
          Grand total
        </span>
        <span
          className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
          data-design-text-token="headline-md"
        >
          {formatINR(draft.total)}
        </span>
      </div>

      {includeCta && (
        <>
          <button
            data-component-id="button-primary"
            data-component-type="button"
            data-component-variant="primary"
            type="button"
            onClick={handleReviewClick}
            className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
          >
            <span data-design-text-token="label-lg">Review invoice</span>
          </button>
          {showErrors && errors.length > 0 && (
            <p
              role="alert"
              className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container text-center"
            >
              Fix {errors.length} {errors.length === 1 ? 'error' : 'errors'} before continuing.
            </p>
          )}
        </>
      )}
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none mx-auto">
      <AppHeader
        activeStep={1}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back to home"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-6xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-6xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        {/* Title + Toggles row (tablet/desktop inline, mobile stacked) */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md">
          <h1
            className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
            data-design-text-token="headline-md"
          >
            Manual invoice entry
          </h1>

          {/* Tablet/Desktop toggles */}
          <div className="hidden md:flex items-center gap-gutter-lg">
            <ToggleSwitch
              checked={draft.showTripColumn}
              onChange={(next) =>
                onChangeDraft((prev) => ({ ...prev, showTripColumn: next }))
              }
              label="Show Trip column"
            />
            <ToggleSwitch
              checked={draft.addGst}
              onChange={(next) =>
                onChangeDraft((prev) => ({ ...prev, addGst: next }))
              }
              label="Add GST"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
            {/* Header Card */}
            <section
              data-component-id="card-elevated"
              data-component-type="card"
              data-component-variant="elevated"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
            >
              <label className="flex flex-col gap-gutter-xs">
                <span
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  data-design-text-token="label-md"
                >
                  Invoice number
                </span>
                <input
                  type="text"
                  value={draft.invoiceNumber}
                  readOnly
                  title="Auto-generated from vehicle number and invoice date"
                  className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-body text-body-md tabular-nums px-gutter-md cursor-default"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <span
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  data-design-text-token="label-md"
                >
                  Invoice date
                </span>
                {editingDate ? (
                  <div className="flex items-center gap-gutter-xs">
                    <input
                      type="text"
                      value={dateInput}
                      onChange={(e) => {
                        setDateInput(e.target.value);
                        setDateError('');
                      }}
                      placeholder="DD/MM/YYYY"
                      className={`min-h-[44px] min-w-0 flex-1 rounded border ${
                        dateError
                          ? 'border-2 border-error'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      } bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                    />
                    <button
                      type="button"
                      onClick={handleSaveDate}
                      className="min-h-[44px] px-gutter-sm rounded bg-primary text-on-primary font-label text-label-md shrink-0"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container px-gutter-sm xl:px-gutter-md py-gutter-sm min-h-[44px]">
                    <span
                      className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap"
                      data-design-text-token="body-sm"
                    >
                      <span className="hidden lg:inline xl:hidden">{formatIsoToDisplay(draft.invoiceDate)}</span>
                      <span className="lg:hidden xl:inline">{invoiceDateLabel}</span>
                      <span className="md:hidden">
                        {isTodayIso(draft.invoiceDate) ? ' (device date)' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDateInput(formatIsoToDisplay(draft.invoiceDate));
                        setDateError('');
                        setEditingDate(true);
                      }}
                      className="font-label text-label-md text-light-on-primary-container dark:text-primary px-gutter-sm py-gutter-xs rounded hover:bg-light-primary-container dark:hover:bg-dark-primary-container shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                )}
                {dateError && (
                  <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                    {dateError}
                  </span>
                )}
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  data-design-text-token="label-md"
                >
                  Customer name
                </span>
                <input
                  type="text"
                  value={draft.customerName}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      customerName: e.target.value,
                    }))
                  }
                  placeholder="Enter customer name"
                  aria-invalid={Boolean(getFieldError('customerName'))}
                  className={`min-h-[44px] w-full rounded border ${
                    getFieldError('customerName')
                      ? 'border-2 border-error'
                      : 'border-light-outline-variant dark:border-dark-outline-variant'
                  } bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                />
                {getFieldError('customerName') && (
                  <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                    {getFieldError('customerName')}
                  </span>
                )}
              </label>
            </section>

            {/* Mobile Toggle Row */}
            <section className="md:hidden rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-sm shadow-sm flex items-center justify-between gap-gutter-md flex-wrap">
              <ToggleSwitch
                checked={draft.showTripColumn}
                onChange={(next) =>
                  onChangeDraft((prev) => ({ ...prev, showTripColumn: next }))
                }
                label="Show Trip column"
              />
              <ToggleSwitch
                checked={draft.addGst}
                onChange={(next) =>
                  onChangeDraft((prev) => ({ ...prev, addGst: next }))
                }
                label="Add GST"
              />
            </section>

            {/* Vehicle Group Cards */}
            {draft.vehicles.map((veh, vi) => {
              const vehErr = getFieldError(`vehicles[${vi}].vehicleNumber`);
              return (
                <section
                  key={veh.id}
                  data-component-id="card-action"
                  data-component-type="card"
                  data-component-variant="action"
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md">
                    <label className="flex flex-col md:flex-row md:items-center gap-gutter-xs md:gap-gutter-md flex-1 md:max-w-xs">
                      <span
                        className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface shrink-0"
                        data-design-text-token="label-md"
                      >
                        <span className="md:hidden">Vehicle number</span>
                        <span className="hidden md:inline">Vehicle</span>
                      </span>
                      <input
                        type="text"
                        value={veh.vehicleNumber}
                        placeholder="KA 01 AB 1234"
                        aria-invalid={Boolean(vehErr)}
                        onChange={(e) =>
                          onChangeDraft((prev) => ({
                            ...prev,
                            vehicles: prev.vehicles.map((v) =>
                              v.id === veh.id
                                ? { ...v, vehicleNumber: e.target.value }
                                : v
                            ),
                          }))
                        }
                        className={`min-h-[44px] w-full rounded border ${
                          vehErr
                            ? 'border-2 border-error'
                            : 'border-light-outline-variant dark:border-dark-outline-variant'
                        } bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-title text-title-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                      />
                    </label>

                    <div className="hidden md:flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeDraft((prev) => ({
                            ...prev,
                            vehicles: prev.vehicles.map((v) =>
                              v.id === veh.id
                                ? {
                                    ...v,
                                    rows: [...v.rows, createEmptyRow(prev.invoiceDate)],
                                  }
                                : v
                            ),
                          }))
                        }
                        className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                      >
                        <span className="material-symbols-outlined text-[18px]">add</span>
                        <span>Add trip row</span>
                      </button>
                      {draft.vehicles.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove vehicle"
                          onClick={() =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              vehicles: prev.vehicles.filter((v) => v.id !== veh.id),
                            }))
                          }
                          className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                        >
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {vehErr && (
                    <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container -mt-2">
                      {vehErr}
                    </span>
                  )}

                  {veh.rows.map((row, ri) => {
                    const rowDateErr = getFieldError(`vehicles[${vi}].rows[${ri}].date`);
                    const rowTripsErr = getFieldError(`vehicles[${vi}].rows[${ri}].trips`);
                    const rowRateErr = getFieldError(`vehicles[${vi}].rows[${ri}].rate`);

                    return (
                      <div
                        key={row.id}
                        className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col md:grid md:grid-cols-12 gap-gutter-sm md:items-end"
                      >
                        {/* Mobile row header */}
                        <div className="flex md:hidden items-center justify-between gap-gutter-sm">
                          <span
                            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            data-design-text-token="label-md"
                          >
                            Trip {ri + 1}
                          </span>
                          <button
                            type="button"
                            aria-label="Delete trip row"
                            onClick={() =>
                              onChangeDraft((prev) => ({
                                ...prev,
                                vehicles: prev.vehicles.map((v) =>
                                  v.id === veh.id
                                    ? {
                                        ...v,
                                        rows:
                                          v.rows.length > 1
                                            ? v.rows.filter((r) => r.id !== row.id)
                                            : [createEmptyRow(prev.invoiceDate)],
                                      }
                                    : v
                                ),
                              }))
                            }
                            className="min-h-[44px] min-w-[44px] -mr-2 rounded inline-flex items-center justify-center text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                          >
                            <span className="material-symbols-outlined text-[20px]">
                              delete
                            </span>
                          </button>
                        </div>

                        <label
                          className={`${
                            draft.showTripColumn ? 'md:col-span-2' : 'md:col-span-3'
                          } flex flex-col gap-gutter-xs`}
                        >
                          <span
                            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            data-design-text-token="label-sm"
                          >
                            <span className="md:hidden">Goods / Travel date</span>
                            <span className="hidden md:inline">Date</span>
                          </span>
                          <input
                            type="text"
                            value={row.dateDisplay}
                            placeholder="DD/MM/YYYY"
                            aria-invalid={Boolean(rowDateErr)}
                            onChange={(e) => {
                              const val = e.target.value;
                              const iso = parseDisplayDateToIso(val);
                              onChangeDraft((prev) => ({
                                ...prev,
                                vehicles: prev.vehicles.map((v) =>
                                  v.id === veh.id
                                    ? {
                                        ...v,
                                        rows: v.rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                dateDisplay: val,
                                                date: iso || r.date,
                                                dateConfirmed: Boolean(iso),
                                              }
                                            : r
                                        ),
                                      }
                                    : v
                                ),
                              }));
                            }}
                            className={`min-h-[44px] w-full rounded border ${
                              rowDateErr
                                ? 'border-2 border-error'
                                : 'border-light-outline-variant dark:border-dark-outline-variant'
                            } bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md md:text-body-sm tabular-nums px-gutter-md md:px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
                          />
                        </label>

                        <label
                          className={`${
                            draft.showTripColumn ? 'md:col-span-4' : 'md:col-span-4'
                          } flex flex-col gap-gutter-xs`}
                        >
                          <span
                            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            data-design-text-token="label-sm"
                          >
                            Particulars
                          </span>
                          <input
                            type="text"
                            value={row.particulars}
                            placeholder="e.g. Bengaluru to Mysuru"
                            onChange={(e) =>
                              onChangeDraft((prev) => ({
                                ...prev,
                                vehicles: prev.vehicles.map((v) =>
                                  v.id === veh.id
                                    ? {
                                        ...v,
                                        rows: v.rows.map((r) =>
                                          r.id === row.id
                                            ? { ...r, particulars: e.target.value }
                                            : r
                                        ),
                                      }
                                    : v
                                ),
                              }))
                            }
                            className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md md:text-body-sm px-gutter-md md:px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </label>

                        {draft.showTripColumn && (
                          <label className="md:col-span-1 flex flex-col gap-gutter-xs">
                            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Trips
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={row.tripsInput}
                              aria-invalid={Boolean(rowTripsErr)}
                              onChange={(e) =>
                                onChangeDraft((prev) => ({
                                  ...prev,
                                  vehicles: prev.vehicles.map((v) =>
                                    v.id === veh.id
                                      ? {
                                          ...v,
                                          rows: v.rows.map((r) =>
                                            r.id === row.id
                                              ? { ...r, tripsInput: e.target.value }
                                              : r
                                          ),
                                        }
                                      : v
                                  ),
                                }))
                              }
                              className={`min-h-[44px] w-full rounded border ${
                                rowTripsErr
                                  ? 'border-2 border-error'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant'
                              } bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md md:text-body-sm tabular-nums text-right px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
                            />
                          </label>
                        )}

                        <div
                          className={`grid grid-cols-2 gap-gutter-sm md:contents`}
                        >
                          <label className="md:col-span-2 flex flex-col gap-gutter-xs">
                            <span
                              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                              data-design-text-token="label-sm"
                            >
                              Rate ₹
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={row.rateInput}
                              placeholder="0.00"
                              aria-invalid={Boolean(rowRateErr)}
                              onChange={(e) =>
                                onChangeDraft((prev) => ({
                                  ...prev,
                                  vehicles: prev.vehicles.map((v) =>
                                    v.id === veh.id
                                      ? {
                                          ...v,
                                          rows: v.rows.map((r) =>
                                            r.id === row.id
                                              ? { ...r, rateInput: e.target.value }
                                              : r
                                          ),
                                        }
                                      : v
                                  ),
                                }))
                              }
                              className={`min-h-[44px] w-full rounded border ${
                                rowRateErr
                                  ? 'border-2 border-error'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant'
                              } bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md md:text-body-sm tabular-nums md:text-right px-gutter-md md:px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
                            />
                          </label>
                          <label className="md:col-span-2 flex flex-col gap-gutter-xs">
                            <span
                              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                              data-design-text-token="label-sm"
                            >
                              Amount ₹
                            </span>
                            <input
                              type="text"
                              value={formatINR(row.amount)}
                              readOnly
                              className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-lg md:text-label-md tabular-nums md:text-right px-gutter-md md:px-gutter-sm"
                            />
                          </label>
                        </div>

                        <div className="hidden md:flex md:col-span-1 justify-end">
                          <button
                            type="button"
                            aria-label="Delete row"
                            onClick={() =>
                              onChangeDraft((prev) => ({
                                ...prev,
                                vehicles: prev.vehicles.map((v) =>
                                  v.id === veh.id
                                    ? {
                                        ...v,
                                        rows:
                                          v.rows.length > 1
                                            ? v.rows.filter((r) => r.id !== row.id)
                                            : [createEmptyRow(prev.invoiceDate)],
                                      }
                                    : v
                                ),
                              }))
                            }
                            className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                          >
                            <span className="material-symbols-outlined text-[20px]">
                              delete
                            </span>
                          </button>
                        </div>

                        {(rowDateErr || rowTripsErr || rowRateErr) && (
                          <div className="md:col-span-12 font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container flex flex-col gap-gutter-xs">
                            {rowDateErr && <span>{rowDateErr}</span>}
                            {rowTripsErr && <span>{rowTripsErr}</span>}
                            {rowRateErr && <span>{rowRateErr}</span>}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        vehicles: prev.vehicles.map((v) =>
                          v.id === veh.id
                            ? {
                                ...v,
                                rows: [...v.rows, createEmptyRow(prev.invoiceDate)],
                              }
                            : v
                        ),
                      }))
                    }
                    className="md:hidden min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      add
                    </span>
                    <span data-design-text-token="label-lg">Add trip row</span>
                  </button>
                </section>
              );
            })}

            <button
              type="button"
              onClick={() =>
                onChangeDraft((prev) => ({
                  ...prev,
                  vehicles: [...prev.vehicles, createEmptyVehicle(prev.invoiceDate)],
                }))
              }
              className="min-h-[44px] w-full rounded border border-dashed border-light-outline dark:border-dark-outline text-light-on-primary-container dark:text-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
            >
              <span
                className="material-symbols-outlined text-[20px] md:hidden"
                aria-hidden="true"
              >
                local_shipping
              </span>
              <span data-design-text-token="label-lg">+ Add vehicle</span>
            </button>

            {/* Desktop Other charges editor card in left column so right Summary sidebar stays compact like Stitch */}
            <section className="hidden lg:flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Other charges
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      otherCharges: [
                        ...prev.otherCharges,
                        { id: uid('chg'), label: '', amount: 0, amountInput: '' },
                      ],
                    }))
                  }
                  className="min-h-[36px] px-gutter-sm rounded text-light-on-primary-container dark:text-primary font-label text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
                >
                  + Add charge
                </button>
              </div>
              {draft.otherCharges.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No additional charges added.
                </p>
              ) : (
                draft.otherCharges.map((ch) => (
                  <div key={ch.id} className="grid grid-cols-12 gap-gutter-sm items-center">
                    <input
                      type="text"
                      value={ch.label}
                      placeholder="Charge description"
                      aria-label="Charge description"
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          otherCharges: prev.otherCharges.map((c) =>
                            c.id === ch.id ? { ...c, label: e.target.value } : c
                          ),
                        }))
                      }
                      className="col-span-7 min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ch.amountInput}
                      placeholder="₹0"
                      aria-label="Charge amount"
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          otherCharges: prev.otherCharges.map((c) =>
                            c.id === ch.id ? { ...c, amountInput: e.target.value } : c
                          ),
                        }))
                      }
                      className="col-span-4 min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums text-right px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        aria-label="Delete charge"
                        onClick={() =>
                          onChangeDraft((prev) => ({
                            ...prev,
                            otherCharges: prev.otherCharges.filter((c) => c.id !== ch.id),
                          }))
                        }
                        className="min-h-[44px] min-w-[44px] rounded inline-flex items-center justify-center text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                      >
                        <span className="material-symbols-outlined text-[20px]">delete</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* Mobile + Tablet Summary & GST */}
            <div className="lg:hidden flex flex-col gap-gutter-lg">
              {gstCard}
              <div className="md:hidden">{summaryCard(false, true)}</div>
              <div className="hidden md:block">{summaryCard(true, true)}</div>
            </div>
          </div>

          {/* Desktop sticky sidebar */}
          <aside className="hidden lg:flex lg:col-span-4 flex-col gap-gutter-lg sticky top-20">
            {summaryCard(true, false)}
            {gstCard}
          </aside>
        </div>
      </main>

      {/* Mobile sticky footer */}
      <div className="md:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant p-page-margin flex flex-col gap-gutter-xs">
        <button
          data-component-id="button-primary"
          data-component-type="button"
          data-component-variant="primary"
          type="button"
          onClick={handleReviewClick}
          className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
        >
          <span data-design-text-token="label-lg">Review invoice</span>
        </button>
        {showErrors && errors.length > 0 && (
          <p
            role="alert"
            className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container text-center"
          >
            Fix {errors.length} {errors.length === 1 ? 'error' : 'errors'} before continuing.
          </p>
        )}
      </div>
    </div>
  );
};
