import React, { useRef, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { InvoiceSheet } from '../components/InvoiceSheet';
import {
  CompanySettings,
  FIXED_FROM_LOCATION,
  InvoiceDraft,
  createEmptyRow,
} from '../types/invoice';
import {
  formatVehicleNumberInput,
  sanitizePhoneInput,
} from '../types/tripRecord';
import {
  formatINR,
  formatIsoToDisplay,
  isTodayIso,
  parseDisplayDateToIso,
  round2,
  validateDraft,
} from '../utils/format';

interface VerifyEditScreenProps {
  draft: InvoiceDraft;
  companySettings: CompanySettings;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onChangeDraft: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onApprove: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

export const VerifyEditScreen: React.FC<VerifyEditScreenProps> = ({
  draft,
  companySettings,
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
  const [showErrors, setShowErrors] = useState(false);
  const [haltingTouched, setHaltingTouched] = useState(false);
  const haltingAmountRef = useRef<HTMLInputElement>(null);

  const issues = validateDraft(draft);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const confirms = issues.filter((i) => i.severity === 'confirm');
  const haltingErr = issues.find((i) => i.field === 'haltingAmount');
  const showHaltingErr = Boolean(
    haltingErr &&
      (showErrors || haltingTouched || (draft.haltingAmountInput || '').trim() !== '')
  );

  const primaryVehicle = draft.vehicles[0];
  const primaryVehId = primaryVehicle?.id;
  const vehErr = issues.find((i) => i.field === 'vehicles[0].vehicleNumber');
  const ownerPhoneErr = issues.find((i) => i.field === 'ownerNumber');
  const driverPhoneErr = issues.find((i) => i.field === 'driverNumber');

  const handleContinue = () => {
    if (haltingErr || ownerPhoneErr || driverPhoneErr || (primaryVehicle?.vehicleNumber && vehErr)) {
      setShowErrors(true);
      setHaltingTouched(true);
      setMobileTab('fields');
      if (haltingErr) {
        haltingAmountRef.current?.focus();
        haltingAmountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    onApprove();
  };

  const showImagePanel =
    Boolean(draft.sourceImageDataUrl) &&
    (draft.source === 'upload' ||
      (draft.source === 'ai' && draft.sourceOrigin === 'upload'));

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

  const inputBase =
    'min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary';
  const readOnlyBase =
    'min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md cursor-default';

  const cardClass =
    'rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md';

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none mx-auto">
      <AppHeader
        activeStep={2}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-7xl"
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-7xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-28 lg:pb-gutter-xl flex flex-col gap-gutter-lg">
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
              {showImagePanel
                ? 'Compare every value with the original image.'
                : 'Review trip, owner, driver, and amount details.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {warnings.length > 0 && (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-md">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  warning
                </span>
                <span>
                  {warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'}
                </span>
              </span>
            )}
            {confirms.length > 0 && (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-md">
                <span>{confirms.length} needs confirmation</span>
              </span>
            )}
            {errors.length > 0 && (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  error
                </span>
                <span>
                  {errors.length} {errors.length === 1 ? 'error' : 'errors'}
                </span>
              </span>
            )}
            {errors.length === 0 && warnings.length === 0 && confirms.length === 0 && (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-label-md">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check_circle
                </span>
                <span>All checks passed</span>
              </span>
            )}
          </div>
        </div>

        {/* Mobile Segmented Control (only shown when this draft has an uploaded source image) */}
        {showImagePanel && (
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
        )}

        {/* Desktop: form cards left, live invoice preview right (plus source image when uploaded) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          {/* Mobile source image tab */}
          {showImagePanel && (
            <section
              className={`${
                mobileTab === 'image' ? 'block' : 'hidden'
              } lg:hidden rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm`}
            >
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant block mb-gutter-sm">
                Source image
              </span>
              <img
                src={draft.sourceImageDataUrl}
                alt="Handwritten invoice source image"
                loading="lazy"
                decoding="async"
                className="w-full aspect-[3/4] rounded-md object-contain bg-light-surface-container dark:bg-dark-surface-container"
              />
            </section>
          )}

          {/* Form Cards Column */}
          <div
            className={`${
              showImagePanel && mobileTab === 'image' ? 'hidden lg:flex' : 'flex'
            } lg:col-span-6 flex-col gap-gutter-lg`}
          >
            {/* Card 1: Trip details (two columns on desktop, one on phones) */}
            <section className={cardClass}>
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Trip details
                </h2>
                <span className="font-mono text-mono-sm px-gutter-sm py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {draft.invoiceNumber}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Vehicle / Lorry No.
                  </span>
                  <input
                    type="text"
                    value={primaryVehicle?.vehicleNumber || ''}
                    placeholder="KA 02 HT 1230"
                    maxLength={13}
                    aria-invalid={Boolean(vehErr)}
                    onChange={(e) => {
                      const val = formatVehicleNumberInput(e.target.value);
                      onChangeDraft((prev) => ({
                        ...prev,
                        vehicles: prev.vehicles.map((v, i) =>
                          i === 0 || v.id === primaryVehId ? { ...v, vehicleNumber: val } : v
                        ),
                      }));
                    }}
                    className={`${inputBase} uppercase ${vehErr ? 'border-2 border-error' : ''}`}
                  />
                  {vehErr && (
                    <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                      {vehErr.message}
                    </span>
                  )}
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Date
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
                    <div className="flex items-center justify-between gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px]">
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums truncate">
                        {invoiceDateLabel}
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

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    From
                  </span>
                  <input
                    type="text"
                    value={FIXED_FROM_LOCATION}
                    readOnly
                    className={`${readOnlyBase} font-medium`}
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    To
                  </span>
                  <input
                    type="text"
                    value={draft.toLocation || ''}
                    placeholder="Enter destination"
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        toLocation: e.target.value.toUpperCase(),
                      }))
                    }
                    className={`${inputBase} uppercase`}
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs md:col-span-2">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Party Name
                  </span>
                  <input
                    type="text"
                    value={draft.customerName}
                    placeholder="Enter party name"
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        customerName: e.target.value.toUpperCase(),
                      }))
                    }
                    className={`${inputBase} uppercase`}
                  />
                </label>
              </div>
            </section>

            {/* Card 2: Owner and driver — 3 columns grouped vertically */}
            <section className={cardClass}>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Owner and driver
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                {/* Column 1: Owner Name, then Owner Number */}
                <div className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Owner Name
                    </span>
                    <input
                      type="text"
                      value={draft.ownerName || ''}
                      placeholder="Enter owner name"
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          ownerName: e.target.value.toUpperCase(),
                        }))
                      }
                      className={`${inputBase} uppercase`}
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Owner Number
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={draft.ownerNumber || ''}
                      placeholder="10 digits"
                      aria-invalid={Boolean(showErrors && ownerPhoneErr)}
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          ownerNumber: sanitizePhoneInput(e.target.value),
                        }))
                      }
                      className={`${inputBase} tabular-nums ${
                        showErrors && ownerPhoneErr ? 'border-2 border-error' : ''
                      }`}
                    />
                    {showErrors && ownerPhoneErr && (
                      <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                        {ownerPhoneErr.message}
                      </span>
                    )}
                  </label>
                </div>

                {/* Column 2: Driver Name, then Driver Number */}
                <div className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Driver Name
                    </span>
                    <input
                      type="text"
                      value={draft.driverName || ''}
                      placeholder="Enter driver name"
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          driverName: e.target.value.toUpperCase(),
                        }))
                      }
                      className={`${inputBase} uppercase`}
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Driver Number
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={draft.driverNumber || ''}
                      placeholder="10 digits"
                      aria-invalid={Boolean(showErrors && driverPhoneErr)}
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          driverNumber: sanitizePhoneInput(e.target.value),
                        }))
                      }
                      className={`${inputBase} tabular-nums ${
                        showErrors && driverPhoneErr ? 'border-2 border-error' : ''
                      }`}
                    />
                    {showErrors && driverPhoneErr && (
                      <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                        {driverPhoneErr.message}
                      </span>
                    )}
                  </label>
                </div>

                {/* Column 3: Total Weight toggle + Total Weight per Ton (always shown) */}
                <div className="flex flex-col gap-gutter-md">
                  <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-sm py-0.5">
                    <ToggleSwitch
                      checked={Boolean(draft.totalWeightEnabled)}
                      onChange={(next) =>
                        onChangeDraft((prev) => ({ ...prev, totalWeightEnabled: next }))
                      }
                      label="Total Weight"
                    />
                  </div>
                  {draft.totalWeightEnabled && (
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Total Weight
                      </span>
                      <input
                        type="text"
                        value={draft.totalWeight || ''}
                        placeholder="nil"
                        onChange={(e) =>
                          onChangeDraft((prev) => ({
                            ...prev,
                            totalWeight: e.target.value.toUpperCase(),
                          }))
                        }
                        className={`${inputBase} uppercase tabular-nums`}
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Total Weight per Ton
                    </span>
                    <input
                      type="text"
                      value={draft.weightPerTon || ''}
                      placeholder="nil"
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          weightPerTon: e.target.value.toUpperCase(),
                        }))
                      }
                      className={`${inputBase} uppercase tabular-nums`}
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* Card 3: Amounts (two columns on desktop, one on phones) */}
            <section className={cardClass}>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Amounts
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-start">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Total Hire Rs.
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.totalHireInput ?? ''}
                    placeholder={draft.subtotal > 0 ? String(draft.subtotal) : '0.00'}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({ ...prev, totalHireInput: e.target.value }))
                    }
                    className={`${inputBase} tabular-nums text-right`}
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Balance Rs.
                  </span>
                  <input
                    type="text"
                    value={formatINR(draft.balance)}
                    readOnly
                    className={`${readOnlyBase} tabular-nums text-right font-semibold`}
                  />
                </label>

                {/* Advance toggle + conditional number input */}
                <div className="md:col-span-2 flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-md py-gutter-xs">
                  <ToggleSwitch
                    checked={Boolean(draft.advanceEnabled)}
                    onChange={(next) =>
                      onChangeDraft((prev) => ({ ...prev, advanceEnabled: next }))
                    }
                    label="Advance"
                  />
                  {draft.advanceEnabled && (
                    <label className="flex flex-col gap-gutter-xs pb-gutter-sm">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Advance Rs.
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.advanceInput || ''}
                        placeholder="0.00"
                        onChange={(e) =>
                          onChangeDraft((prev) => ({ ...prev, advanceInput: e.target.value }))
                        }
                        className={`${inputBase} bg-light-surface dark:bg-dark-surface tabular-nums text-right`}
                      />
                    </label>
                  )}
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Commission Rs.
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.commissionInput || ''}
                    placeholder="0.00"
                    onChange={(e) =>
                      onChangeDraft((prev) => ({ ...prev, commissionInput: e.target.value }))
                    }
                    className={`${inputBase} tabular-nums text-right`}
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Total Rs.
                    </span>
                    {draft.totalManuallyEdited && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeDraft((prev) => ({
                            ...prev,
                            totalManuallyEdited: false,
                            totalOverrideInput: '',
                          }))
                        }
                        className="font-label text-label-sm text-light-on-primary-container dark:text-primary hover:underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={
                      draft.totalManuallyEdited
                        ? draft.totalOverrideInput ?? ''
                        : String(draft.total)
                    }
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        totalManuallyEdited: true,
                        totalOverrideInput: e.target.value,
                      }))
                    }
                    className={`${inputBase} bg-light-surface-container/60 dark:bg-dark-surface-container-high/60 tabular-nums text-right font-bold`}
                  />
                </div>

                {/* Mamul toggle + conditional text note & number input */}
                <div className="md:col-span-2 flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-md py-gutter-xs">
                  <ToggleSwitch
                    checked={Boolean(draft.mamulEnabled)}
                    onChange={(next) =>
                      onChangeDraft((prev) => ({ ...prev, mamulEnabled: next }))
                    }
                    label="Mamul"
                  />
                  {draft.mamulEnabled && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm pb-gutter-sm">
                      <label className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Name or note
                        </span>
                        <input
                          type="text"
                          value={draft.mamulNote || ''}
                          placeholder="Enter name or note"
                          onChange={(e) =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              mamulNote: e.target.value.toUpperCase(),
                            }))
                          }
                          className={`${inputBase} uppercase bg-light-surface dark:bg-dark-surface`}
                        />
                      </label>
                      <label className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Mamul Rs.
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={draft.mamulAmountInput || ''}
                          placeholder="0.00"
                          onChange={(e) =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              mamulAmountInput: e.target.value,
                            }))
                          }
                          className={`${inputBase} bg-light-surface dark:bg-dark-surface tabular-nums text-right`}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Halting toggle + optional description & required numeric amount */}
                <div className="md:col-span-2 flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-md py-gutter-xs">
                  <ToggleSwitch
                    checked={Boolean(draft.haltingEnabled)}
                    onChange={(next) => {
                      setHaltingTouched(false);
                      onChangeDraft((prev) => ({ ...prev, haltingEnabled: next }));
                    }}
                    label="Halting"
                  />
                  {draft.haltingEnabled && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm pb-gutter-sm">
                      <label className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Halting Description (optional)
                        </span>
                        <input
                          type="text"
                          value={draft.haltingDescription || ''}
                          placeholder="Enter halting description"
                          onChange={(e) =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              haltingDescription: e.target.value.toUpperCase(),
                            }))
                          }
                          className={`${inputBase} uppercase bg-light-surface dark:bg-dark-surface`}
                        />
                      </label>
                      <label className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Halting Amount Rs. *
                        </span>
                        <input
                          ref={haltingAmountRef}
                          type="text"
                          inputMode="decimal"
                          required
                          aria-required="true"
                          aria-invalid={showHaltingErr}
                          value={draft.haltingAmountInput || ''}
                          placeholder="0.00"
                          onBlur={() => setHaltingTouched(true)}
                          onChange={(e) =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              haltingAmountInput: e.target.value,
                            }))
                          }
                          className={`${inputBase} bg-light-surface dark:bg-dark-surface tabular-nums text-right ${
                            showHaltingErr ? 'border-2 border-error' : ''
                          }`}
                        />
                        {showHaltingErr && haltingErr && (
                          <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                            {haltingErr.message}
                          </span>
                        )}
                      </label>
                    </div>
                  )}
                </div>

                <label className="flex flex-col gap-gutter-xs md:col-span-2">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Note: OFFICE ADVANCE Rs.
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.officeAdvanceInput || ''}
                    placeholder="0.00"
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        officeAdvanceInput: e.target.value,
                      }))
                    }
                    className={`${inputBase} tabular-nums text-right`}
                  />
                </label>
              </div>
            </section>

            {/* Card 4: Trip table (existing trip rows + add/remove + vehicle subtotal) */}
            {draft.vehicles.map((veh) => {
              const vehSubtotal = round2(veh.rows.reduce((sum, r) => sum + r.amount, 0));
              return (
                <section key={veh.id} className={cardClass}>
                  <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Trip table
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          vehicles: prev.vehicles.map((v) =>
                            v.id === veh.id
                              ? { ...v, rows: [...v.rows, createEmptyRow(prev.invoiceDate)] }
                              : v
                          ),
                        }))
                      }
                      className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                    >
                      <span className="material-symbols-outlined text-[18px]">add</span>
                      <span>Add row</span>
                    </button>
                  </div>

                  <div className="flex flex-col gap-gutter-sm">
                    {veh.rows.map((row, ri) => {
                      const rowDateErr = issues.find(
                        (i) => i.rowId === row.id && i.field.endsWith('.date')
                      );
                      return (
                        <div
                          key={row.id}
                          className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              S.No {ri + 1}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove trip row"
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
                              className="min-h-[36px] min-w-[36px] rounded inline-flex items-center justify-center text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                            >
                              <span className="material-symbols-outlined text-[20px]">delete</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm">
                            <label className="md:col-span-3 flex flex-col gap-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Date
                              </span>
                              <input
                                type="text"
                                value={row.dateDisplay}
                                placeholder="DD/MM/YYYY"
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
                                  rowDateErr?.severity === 'error'
                                    ? 'border-2 border-error'
                                    : rowDateErr?.severity === 'confirm'
                                    ? 'border-2 border-warning'
                                    : 'border-light-outline-variant dark:border-dark-outline-variant'
                                } bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary`}
                              />
                              {rowDateErr?.severity === 'confirm' && (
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
                                                r.id === row.id
                                                  ? { ...r, dateConfirmed: true }
                                                  : r
                                              ),
                                            }
                                          : v
                                      ),
                                    }))
                                  }
                                  className="min-h-[32px] px-gutter-sm rounded bg-warning text-on-warning font-label text-label-sm self-start"
                                >
                                  Confirm date
                                </button>
                              )}
                            </label>

                            <label className="md:col-span-4 flex flex-col gap-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Particulars
                              </span>
                              <input
                                type="text"
                                value={row.particulars}
                                placeholder="e.g. Bangalore to Vellore"
                                onChange={(e) =>
                                  onChangeDraft((prev) => ({
                                    ...prev,
                                    vehicles: prev.vehicles.map((v) =>
                                      v.id === veh.id
                                        ? {
                                            ...v,
                                            rows: v.rows.map((r) =>
                                              r.id === row.id
                                                ? { ...r, particulars: e.target.value.toUpperCase() }
                                                : r
                                            ),
                                          }
                                        : v
                                    ),
                                  }))
                                }
                                className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-sm uppercase px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary"
                              />
                            </label>

                            <label className="md:col-span-2 flex flex-col gap-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Rate ₹
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={row.rateInput}
                                placeholder="0.00"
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
                                className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-sm tabular-nums text-right px-gutter-sm focus:border-primary focus:ring-1 focus:ring-primary"
                              />
                            </label>

                            <label className="md:col-span-3 flex flex-col gap-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Amount ₹
                              </span>
                              <input
                                type="text"
                                value={formatINR(row.amount)}
                                readOnly
                                className="min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md tabular-nums text-right px-gutter-sm cursor-default"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    <span>Vehicle subtotal ({veh.vehicleNumber || '-'})</span>
                    <span className="tabular-nums">{formatINR(vehSubtotal)}</span>
                  </div>
                </section>
              );
            })}

            {/* Desktop Action Row */}
            <div className="hidden lg:flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Total
                </span>
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatINR(draft.total)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleContinue}
                className="min-h-[44px] px-gutter-xl rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
              >
                Approve and preview
              </button>
            </div>
          </div>

          {/* Desktop Right Column: Uploaded source image (if upload/ai-from-upload) + Live Invoice Preview */}
          <aside className="hidden lg:flex lg:col-span-6 flex-col gap-gutter-lg sticky top-20">
            {showImagePanel && (
              <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant block mb-gutter-sm">
                  Source image
                </span>
                <img
                  src={draft.sourceImageDataUrl}
                  alt="Handwritten invoice source image"
                  loading="lazy"
                  decoding="async"
                  className="w-full max-h-64 aspect-[4/3] rounded-md object-contain bg-light-surface-container dark:bg-dark-surface-container"
                />
              </section>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Live invoice preview
              </span>
              <InvoiceSheet draft={draft} companySettings={companySettings} compact />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile & Tablet sticky bottom bar with Total and Continue button */}
      <div className="ssrl-safe-bottom lg:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant px-page-margin md:px-gutter-xl pt-gutter-md flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col shrink-0">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Total
          </span>
          <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatINR(draft.total)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleContinue}
          className="min-h-[44px] flex-1 max-w-[220px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
