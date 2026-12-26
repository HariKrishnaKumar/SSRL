import React, { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { InvoiceDraft } from '../types/invoice';
import {
  formatINR,
  formatIsoToDisplay,
  isTodayIso,
  parseDisplayDateToIso,
  validateDraft,
} from '../utils/format';

interface VerifyEditScreenProps {
  draft: InvoiceDraft;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onChangeDraft: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onApprove: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const VerifyEditScreen: React.FC<VerifyEditScreenProps> = ({
  draft,
  resolvedTheme,
  onOpenTheme,
  onBack,
  onChangeDraft,
  onApprove,
  onNavigateStep,
}) => {
  const [mobileTab, setMobileTab] = useState<'image' | 'fields'>('fields');
  const [editingDate, setEditingDate] = useState(false);
  const [dateInput, setDateInput] = useState(formatIsoToDisplay(draft.invoiceDate));
  const [dateError, setDateError] = useState('');

  const issues = validateDraft(draft);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const confirms = issues.filter((i) => i.severity === 'confirm');

  const isChangedFromAi = (
    field: 'invoiceNumber' | 'customerName' | 'vehicleNumber' | 'dateDisplay' | 'particulars' | 'tripsInput' | 'rateInput',
    current: string,
    vehId?: string,
    rowId?: string
  ): boolean => {
    if (!draft.aiOriginal) return false;
    if (field === 'invoiceNumber') return current !== draft.aiOriginal.invoiceNumber;
    if (field === 'customerName') return current !== draft.aiOriginal.customerName;
    if (!vehId) return false;
    const origVeh = draft.aiOriginal.vehicles[vehId];
    if (!origVeh) return false;
    if (field === 'vehicleNumber') return current !== origVeh.vehicleNumber;
    if (!rowId) return false;
    const origRow = origVeh.rows[rowId];
    if (!origRow) return false;
    return current !== origRow[field];
  };

  const getIssue = (fieldKey: string) => issues.find((i) => i.field === fieldKey);

  const borderClass = (
    hasError: boolean,
    needsAttention: boolean
  ): string => {
    if (hasError) return 'border-2 border-error';
    if (needsAttention) return 'border-2 border-warning';
    return 'border border-light-outline-variant dark:border-dark-outline-variant';
  };

  const handleSaveDate = () => {
    const iso = parseDisplayDateToIso(dateInput);
    if (!iso) {
      setDateError('Use DD/MM/YYYY format.');
      return;
    }
    setDateError('');
    onChangeDraft((prev) => ({ ...prev, invoiceDate: iso }));
    setEditingDate(false);
  };

  const invoiceDateLabel = isTodayIso(draft.invoiceDate)
    ? `Today · ${formatIsoToDisplay(draft.invoiceDate)}`
    : formatIsoToDisplay(draft.invoiceDate);

  const sourceImageContent = draft.sourceImageDataUrl ? (
    <img
      src={draft.sourceImageDataUrl}
      alt="Handwritten invoice source image"
      className="w-full rounded-md object-cover"
    />
  ) : (
    <div className="rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container py-16 px-gutter-lg flex flex-col items-center justify-center gap-gutter-sm text-center">
      <span
        className="material-symbols-outlined text-[36px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
        aria-hidden="true"
      >
        image
      </span>
      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        No source image attached. You can still verify and edit every field below.
      </p>
    </div>
  );

  // Flatten rows with their vehicle reference for display matching Stitch
  let globalRowIndex = 0;

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none mx-auto">
      <AppHeader
        activeStep={2}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-6xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-6xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-28 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        {/* Heading + Chips */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-sm md:gap-gutter-md flex-wrap">
          <div className="flex flex-col gap-gutter-xs">
            <h1
              className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
              data-design-text-token="headline-md"
            >
              Verify and edit
            </h1>
            <p
              className="font-body text-body-sm lg:text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              data-design-text-token="body-sm"
            >
              Compare every value with the original image.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {warnings.length > 0 && (
              <span
                data-component-id="chip-warning"
                data-component-type="chip"
                data-component-variant="warning"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  warning
                </span>
                <span data-design-text-token="label-md">
                  {warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'}
                </span>
              </span>
            )}
            {confirms.length > 0 && (
              <span
                data-component-id="chip-warning"
                data-component-type="chip"
                data-component-variant="warning"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-md"
              >
                <span data-design-text-token="label-md">
                  {confirms.length} needs confirmation
                </span>
              </span>
            )}
            {errors.length > 0 && (
              <span
                data-component-id="chip-error"
                data-component-type="chip"
                data-component-variant="error"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  error
                </span>
                <span data-design-text-token="label-md">
                  {errors.length} {errors.length === 1 ? 'error' : 'errors'}
                </span>
              </span>
            )}
            {errors.length === 0 && warnings.length === 0 && confirms.length === 0 && (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-label-md">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check_circle
                </span>
                <span data-design-text-token="label-md">All checks passed</span>
              </span>
            )}
          </div>
        </div>

        {/* Mobile Segmented Control */}
        <div className="md:hidden grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={() => setMobileTab('image')}
            className={
              mobileTab === 'image'
                ? 'min-h-[40px] rounded-sm bg-light-surface dark:bg-dark-surface shadow-sm font-label text-label-md text-light-on-surface dark:text-dark-on-surface'
                : 'min-h-[40px] rounded-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }
          >
            Source image
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('fields')}
            className={
              mobileTab === 'fields'
                ? 'min-h-[40px] rounded-sm bg-light-surface dark:bg-dark-surface shadow-sm font-label text-label-md text-light-on-surface dark:text-dark-on-surface'
                : 'min-h-[40px] rounded-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }
          >
            Fields
          </button>
        </div>

        {/* Side-by-side on tablet/desktop, tabbed on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          {/* Source Image Panel */}
          <section
            className={`${
              mobileTab === 'image' ? 'block' : 'hidden md:block'
            } lg:col-span-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm md:sticky md:top-20`}
          >
            <span className="hidden md:block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-gutter-sm">
              Source image
            </span>
            {sourceImageContent}
          </section>

          {/* Fields Column */}
          <div
            className={`${
              mobileTab === 'fields' ? 'flex' : 'hidden md:flex'
            } lg:col-span-7 flex-col gap-gutter-md lg:gap-gutter-lg`}
          >
            {/* Header Fields */}
            <section
              data-component-id="card-elevated"
              data-component-type="card"
              data-component-variant="elevated"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm grid grid-cols-1 lg:grid-cols-3 gap-gutter-md"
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
                {draft.aiRawHeader?.invoiceNumber && (
                  <span
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    data-design-text-token="body-sm"
                  >
                    Read as: {draft.aiRawHeader.invoiceNumber}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  data-design-text-token="label-md"
                >
                  Customer
                </span>
                <input
                  type="text"
                  value={draft.customerName}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({ ...prev, customerName: e.target.value }))
                  }
                  className={`min-h-[44px] w-full rounded ${borderClass(
                    Boolean(getIssue('customerName')),
                    isChangedFromAi('customerName', draft.customerName)
                  )} bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                />
                {draft.aiRawHeader?.customerName && (
                  <span
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    data-design-text-token="body-sm"
                  >
                    Read as: {draft.aiRawHeader.customerName}
                  </span>
                )}
                {getIssue('customerName') && (
                  <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                    {getIssue('customerName')?.message}
                  </span>
                )}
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
                      } bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums px-gutter-md`}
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
                  <div className="flex items-center justify-between rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px]">
                    <span
                      className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums truncate"
                      data-design-text-token="body-sm"
                    >
                      {invoiceDateLabel}
                      <span className="lg:hidden">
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
                      className="font-label text-label-md text-light-on-primary-container dark:text-primary shrink-0"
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
            </section>

            {/* Trip Row Cards */}
            {draft.vehicles.map((veh, vi) =>
              veh.rows.map((row, ri) => {
                globalRowIndex += 1;
                const displayIndex = globalRowIndex;
                const dateErr = getIssue(`vehicles[${vi}].rows[${ri}].date`);
                const dateNeedsConfirm = dateErr?.severity === 'confirm';
                const dateIsError = dateErr?.severity === 'error';
                const rateErr = getIssue(`vehicles[${vi}].rows[${ri}].rate`);
                const tripsErr = getIssue(`vehicles[${vi}].rows[${ri}].trips`);
                const partWarn = getIssue(`vehicles[${vi}].rows[${ri}].particulars`);
                const vehErr = getIssue(`vehicles[${vi}].vehicleNumber`);

                const rowHasError = Boolean(dateIsError || rateErr || tripsErr || vehErr);
                const rowNeedsReview =
                  !rowHasError &&
                  Boolean(
                    dateNeedsConfirm ||
                      partWarn ||
                      isChangedFromAi('vehicleNumber', veh.vehicleNumber, veh.id) ||
                      isChangedFromAi('dateDisplay', row.dateDisplay, veh.id, row.id) ||
                      isChangedFromAi('particulars', row.particulars, veh.id, row.id) ||
                      isChangedFromAi('tripsInput', row.tripsInput, veh.id, row.id) ||
                      isChangedFromAi('rateInput', row.rateInput, veh.id, row.id)
                  );

                return (
                  <section
                    key={row.id}
                    data-component-id="card-elevated"
                    data-component-type="card"
                    data-component-variant="elevated"
                    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                        data-design-text-token="title-md"
                      >
                        Row {displayIndex}
                      </span>
                      {rowHasError ? (
                        <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm">
                          Error
                        </span>
                      ) : rowNeedsReview ? (
                        <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm">
                          Needs review
                        </span>
                      ) : (
                        <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-label-sm">
                          OK
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <span
                        className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                        data-design-text-token="label-md"
                      >
                        Goods / Travel date
                      </span>
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <input
                          type="text"
                          value={row.dateDisplay}
                          placeholder="DD/MM/YYYY"
                          aria-invalid={dateIsError}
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
                          className={`min-h-[44px] min-w-0 flex-1 rounded ${borderClass(
                            dateIsError,
                            dateNeedsConfirm ||
                              isChangedFromAi('dateDisplay', row.dateDisplay, veh.id, row.id)
                          )} bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md tabular-nums px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                        />
                        {dateNeedsConfirm && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeDraft((prev) => ({
                                ...prev,
                                vehicles: prev.vehicles.map((v) =>
                                  v.id === veh.id
                                    ? {
                                        ...v,
                                        rows: v.rows.map((r) =>
                                          r.id === row.id ? { ...r, dateConfirmed: true } : r
                                        ),
                                      }
                                    : v
                                ),
                              }))
                            }
                            className="min-h-[44px] px-gutter-md rounded bg-warning text-on-warning font-label text-label-md shrink-0"
                          >
                            Confirm date
                          </button>
                        )}
                      </div>
                      {row.rawValues?.date && (
                        <span
                          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          data-design-text-token="body-sm"
                        >
                          Read as: {row.rawValues.date}
                        </span>
                      )}
                      {dateIsError && (
                        <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                          {dateErr?.message}
                        </span>
                      )}
                    </div>

                    <label className="flex flex-col gap-gutter-xs">
                      <span
                        className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                        data-design-text-token="label-md"
                      >
                        Vehicle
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
                              v.id === veh.id ? { ...v, vehicleNumber: e.target.value } : v
                            ),
                          }))
                        }
                        className={`min-h-[44px] w-full rounded ${borderClass(
                          Boolean(vehErr),
                          isChangedFromAi('vehicleNumber', veh.vehicleNumber, veh.id)
                        )} bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                      />
                      {veh.rawVehicleNumber && (
                        <span
                          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          data-design-text-token="body-sm"
                        >
                          Read as: {veh.rawVehicleNumber}
                        </span>
                      )}
                      {vehErr && (
                        <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                          {vehErr.message}
                        </span>
                      )}
                    </label>
                    </div>

                    <label className="flex flex-col gap-gutter-xs">
                      <span
                        className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                        data-design-text-token="label-md"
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
                        className={`min-h-[44px] w-full rounded ${borderClass(
                          false,
                          Boolean(partWarn) ||
                            isChangedFromAi('particulars', row.particulars, veh.id, row.id)
                        )} bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary`}
                      />
                      {row.rawValues?.particulars && (
                        <span
                          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          data-design-text-token="body-sm"
                        >
                          Read as: {row.rawValues.particulars}
                        </span>
                      )}
                    </label>

                    <div className="grid grid-cols-3 gap-gutter-sm">
                      <label className="flex flex-col gap-gutter-xs">
                        <span
                          className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          data-design-text-token="label-sm"
                        >
                          Trips
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.tripsInput}
                          aria-invalid={Boolean(tripsErr)}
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
                          className={`min-h-[44px] w-full rounded ${borderClass(
                            Boolean(tripsErr),
                            isChangedFromAi('tripsInput', row.tripsInput, veh.id, row.id)
                          )} bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md tabular-nums px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
                        />
                      </label>
                      <label className="flex flex-col gap-gutter-xs">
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
                          placeholder="Enter rate"
                          aria-invalid={Boolean(rateErr)}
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
                          className={`min-h-[44px] w-full rounded ${borderClass(
                            Boolean(rateErr),
                            isChangedFromAi('rateInput', row.rateInput, veh.id, row.id)
                          )} bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md tabular-nums px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
                        />
                      </label>
                      <label className="flex flex-col gap-gutter-xs">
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
                          className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md tabular-nums px-gutter-sm"
                        />
                      </label>
                    </div>
                    {rateErr && (
                      <span
                        className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container -mt-2"
                        data-design-text-token="body-sm"
                      >
                        {rateErr.message}
                      </span>
                    )}
                    {tripsErr && (
                      <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container -mt-2">
                        {tripsErr.message}
                      </span>
                    )}
                  </section>
                );
              })
            )}

            {/* Totals strip */}
            <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex items-center justify-between">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Grand total
              </span>
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatINR(draft.total)}
              </span>
            </section>

            {/* Tablet/Desktop Action Row */}
            <div className="hidden md:flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-xs lg:gap-gutter-md">
              <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                {errors.length > 0
                  ? `Resolve ${errors.length} ${errors.length === 1 ? 'error' : 'errors'} above before continuing.`
                  : ''}
              </span>
              <button
                type="button"
                disabled={errors.length > 0}
                onClick={onApprove}
                className="min-h-[44px] w-full lg:w-auto lg:px-gutter-xl rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Approve and preview
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile sticky footer */}
      <div className="md:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant p-page-margin flex flex-col gap-gutter-xs">
        <button
          data-component-id={errors.length > 0 ? 'button-primary-disabled' : 'button-primary'}
          data-component-type="button"
          data-component-variant="primary"
          type="button"
          disabled={errors.length > 0}
          onClick={onApprove}
          className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <span data-design-text-token="label-lg">Approve and preview</span>
        </button>
        {errors.length > 0 && (
          <span
            className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container text-center"
            data-design-text-token="body-sm"
          >
            Resolve {errors.length} {errors.length === 1 ? 'error' : 'errors'} above before continuing.
          </span>
        )}
      </div>
    </div>
  );
};
