import React from 'react';
import { ToggleSwitch } from './ToggleSwitch';
import {
  TripFormErrors,
  TripFormState,
  computeTripFormTotals,
  formatVehicleNumberInput,
  isValidVehicleNumber,
  sanitizePhoneInput,
} from '../types/tripRecord';
import { FIXED_FROM_LOCATION } from '../types/invoice';
import { formatINR } from '../utils/format';

interface TripRecordFormCardsProps {
  form: TripFormState;
  errors: TripFormErrors;
  showErrors: boolean;
  onChange: (updater: (prev: TripFormState) => TripFormState) => void;
  vehicleSummary?: { count: number; totalSum: number; lastDate: string } | null;
  vehicleSummaryLoading?: boolean;
  /** Compact mode for Bulk Entry rows */
  compact?: boolean;
}

export const TripRecordFormCards: React.FC<TripRecordFormCardsProps> = ({
  form,
  errors,
  showErrors,
  onChange,
  vehicleSummary,
  vehicleSummaryLoading,
  compact = false,
}) => {
  const totals = computeTripFormTotals(form);
  const inputBase =
    'min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md focus:border-primary focus:ring-1 focus:ring-primary';
  const readOnlyBase =
    'min-h-[44px] w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-body text-body-md px-gutter-md cursor-default';
  const cardClass = compact
    ? 'flex flex-col gap-gutter-md'
    : 'rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-lg shadow-sm flex flex-col gap-gutter-md';

  const labelClass =
    'font-label text-[11px] uppercase tracking-[0.06em] text-light-on-surface-variant dark:text-dark-on-surface-variant';
  const helperClass =
    'font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant';
  const errClass = (msg?: string) =>
    showErrors && msg ? 'border-2 border-error' : '';
  const validClass = (ok: boolean) =>
    ok ? 'border-success' : '';
  const vehValid = isValidVehicleNumber(form.vehicle);
  const ownerPhoneValid = sanitizePhoneInput(form.ownerNumber).length === 10;
  const driverPhoneValid = sanitizePhoneInput(form.driverNumber).length === 10;

  const renderErr = (msg?: string) =>
    showErrors && msg ? (
      <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
        {msg}
      </span>
    ) : null;

  return (
    <div className={compact ? 'flex flex-col gap-gutter-md' : 'flex flex-col gap-gutter-lg'}>
      {/* Card 1: Trip details */}
      <section className={cardClass}>
        {!compact && (
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Trip details
          </h2>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Date *
            </span>
            <input
              type="text"
              value={form.date}
              placeholder="DD/MM/YYYY"
              aria-invalid={Boolean(showErrors && errors.date)}
              onChange={(e) => onChange((p) => ({ ...p, date: e.target.value }))}
              className={`${inputBase} tabular-nums ${errClass(errors.date)}`}
            />
            {renderErr(errors.date)}
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className={labelClass}>
              Vehicle Number *
            </span>
            <input
              type="text"
              value={form.vehicle}
              placeholder="KA 02 HT 1230"
              maxLength={13}
              aria-invalid={Boolean(showErrors && errors.vehicle)}
              onChange={(e) =>
                onChange((p) => ({ ...p, vehicle: formatVehicleNumberInput(e.target.value) }))
              }
              className={`${inputBase} uppercase ${errClass(errors.vehicle) || validClass(vehValid)}`}
            />
            {renderErr(errors.vehicle) || (
              <span className={helperClass}>Format: AA 00 AA 0000 (e.g. KA 02 HT 1230)</span>
            )}
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Party *
            </span>
            <input
              type="text"
              value={form.party}
              placeholder="ENTER PARTY NAME"
              aria-invalid={Boolean(showErrors && errors.party)}
              onChange={(e) => onChange((p) => ({ ...p, party: e.target.value.toUpperCase() }))}
              className={`${inputBase} uppercase ${errClass(errors.party)}`}
            />
            {renderErr(errors.party)}
          </label>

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

          <label className="flex flex-col gap-gutter-xs md:col-span-2 lg:col-span-2">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              To
            </span>
            <input
              type="text"
              value={form.to}
              placeholder="Enter destination (empty saves as nil)"
              onChange={(e) => onChange((p) => ({ ...p, to: e.target.value.toUpperCase() }))}
              className={`${inputBase} uppercase`}
            />
          </label>
        </div>

        {/* Live Vehicle Summary Card (when typing vehicle number on Add Trip Record) */}
        {!compact && form.vehicle.trim() && (vehicleSummary || vehicleSummaryLoading) && (
          <div className="rounded-md border border-primary/40 bg-light-primary-container/60 dark:bg-dark-primary-container/50 p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-xs min-w-0">
              <span
                className="material-symbols-outlined text-[20px] text-light-on-primary-container dark:text-dark-on-primary-container shrink-0"
                aria-hidden="true"
              >
                local_shipping
              </span>
              <span className="font-label text-label-md text-light-on-primary-container dark:text-dark-on-primary-container truncate">
                {form.vehicle.trim()} history
              </span>
            </div>
            {vehicleSummaryLoading && !vehicleSummary ? (
              <span className="font-body text-body-sm text-light-on-primary-container dark:text-dark-on-primary-container">
                Checking sheet…
              </span>
            ) : vehicleSummary ? (
              <div className="grid grid-cols-3 gap-gutter-md text-left sm:text-right w-full sm:w-auto">
                <div>
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Records
                  </span>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {vehicleSummary.count}
                  </span>
                </div>
                <div>
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Total sum
                  </span>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {formatINR(vehicleSummary.totalSum)}
                  </span>
                </div>
                <div>
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Last trip
                  </span>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {vehicleSummary.lastDate}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Card 2: Owner and Driver (3 columns on desktop, 1 on phones) */}
      <section className={cardClass}>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Owner and Driver
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          {/* Column 1: Owner Name, Owner Number */}
          <div className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Owner Name
              </span>
              <input
                type="text"
                value={form.ownerName}
                placeholder="nil"
                onChange={(e) =>
                  onChange((p) => ({ ...p, ownerName: e.target.value.toUpperCase() }))
                }
                className={`${inputBase} uppercase`}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>
                Owner Number
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.ownerNumber}
                placeholder="10 digits or empty for nil"
                aria-invalid={Boolean(showErrors && errors.ownerNumber)}
                onChange={(e) =>
                  onChange((p) => ({ ...p, ownerNumber: sanitizePhoneInput(e.target.value) }))
                }
                className={`${inputBase} tabular-nums ${errClass(errors.ownerNumber) || validClass(ownerPhoneValid)}`}
              />
              {renderErr(errors.ownerNumber) || (
                <span className={helperClass}>10 digits, or leave empty for nil</span>
              )}
            </label>
          </div>

          {/* Column 2: Driver Name, Driver Number */}
          <div className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Driver Name
              </span>
              <input
                type="text"
                value={form.driverName}
                placeholder="nil"
                onChange={(e) =>
                  onChange((p) => ({ ...p, driverName: e.target.value.toUpperCase() }))
                }
                className={`${inputBase} uppercase`}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>
                Driver Number
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.driverNumber}
                placeholder="10 digits or empty for nil"
                aria-invalid={Boolean(showErrors && errors.driverNumber)}
                onChange={(e) =>
                  onChange((p) => ({ ...p, driverNumber: sanitizePhoneInput(e.target.value) }))
                }
                className={`${inputBase} tabular-nums ${errClass(errors.driverNumber) || validClass(driverPhoneValid)}`}
              />
              {renderErr(errors.driverNumber) || (
                <span className={helperClass}>10 digits, or leave empty for nil</span>
              )}
            </label>
          </div>

          {/* Column 3: Total Weight toggle + Total Weight per Ton (always shown) */}
          <div className="flex flex-col gap-gutter-md">
            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-sm py-0.5">
              <ToggleSwitch
                checked={form.totalWeightEnabled}
                onChange={(next) =>
                  onChange((p) => ({ ...p, totalWeightEnabled: next }))
                }
                label="Total Weight"
              />
            </div>
            {form.totalWeightEnabled && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Total Weight
                </span>
                <input
                  type="text"
                  value={form.totalWeight}
                  placeholder="nil"
                  onChange={(e) =>
                    onChange((p) => ({ ...p, totalWeight: e.target.value.toUpperCase() }))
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
                value={form.totalWeightPerTon}
                placeholder="nil"
                onChange={(e) =>
                  onChange((p) => ({ ...p, totalWeightPerTon: e.target.value.toUpperCase() }))
                }
                className={`${inputBase} uppercase tabular-nums`}
              />
            </label>
          </div>
        </div>
      </section>

      {/* Card 3: Amounts */}
      <section className={cardClass}>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Amounts
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-start">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Trip Amount *
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={form.tripAmount}
              placeholder="0.00"
              aria-invalid={Boolean(showErrors && errors.tripAmount)}
              onChange={(e) => onChange((p) => ({ ...p, tripAmount: e.target.value }))}
              className={`${inputBase} tabular-nums text-right ${errClass(errors.tripAmount)}`}
            />
            {renderErr(errors.tripAmount)}
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Commission *
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={form.commission}
              placeholder="0.00"
              aria-invalid={Boolean(showErrors && errors.commission)}
              onChange={(e) => onChange((p) => ({ ...p, commission: e.target.value }))}
              className={`${inputBase} tabular-nums text-right ${errClass(errors.commission)}`}
            />
            {renderErr(errors.commission)}
          </label>

          {/* Halting toggle */}
          <div className="md:col-span-2 flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-md py-gutter-xs">
            <ToggleSwitch
              checked={form.haltingEnabled}
              onChange={(next) => onChange((p) => ({ ...p, haltingEnabled: next }))}
              label="Halting"
            />
            {form.haltingEnabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm pb-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Halting Amount *
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.haltingAmount}
                    placeholder="0.00"
                    aria-invalid={Boolean(showErrors && errors.haltingAmount)}
                    onChange={(e) =>
                      onChange((p) => ({ ...p, haltingAmount: e.target.value }))
                    }
                    className={`${inputBase} bg-light-surface dark:bg-dark-surface tabular-nums text-right ${errClass(
                      errors.haltingAmount
                    )}`}
                  />
                  {renderErr(errors.haltingAmount)}
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Halting Description (optional)
                  </span>
                  <input
                    type="text"
                    value={form.haltingDescription}
                    placeholder="Optional note"
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        haltingDescription: e.target.value.toUpperCase(),
                      }))
                    }
                    className={`${inputBase} uppercase bg-light-surface dark:bg-dark-surface`}
                  />
                </label>
              </div>
            )}
          </div>

          {/* Mamul toggle */}
          <div className="md:col-span-2 flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-md py-gutter-xs">
            <ToggleSwitch
              checked={form.mamulEnabled}
              onChange={(next) => onChange((p) => ({ ...p, mamulEnabled: next }))}
              label="Mamul"
            />
            {form.mamulEnabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm pb-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Name or note
                  </span>
                  <input
                    type="text"
                    value={form.mamulNote}
                    placeholder="Enter name or note"
                    onChange={(e) =>
                      onChange((p) => ({ ...p, mamulNote: e.target.value.toUpperCase() }))
                    }
                    className={`${inputBase} uppercase bg-light-surface dark:bg-dark-surface`}
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Mamul Amount
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.mamulAmount}
                    placeholder="0.00"
                    onChange={(e) => onChange((p) => ({ ...p, mamulAmount: e.target.value }))}
                    className={`${inputBase} bg-light-surface dark:bg-dark-surface tabular-nums text-right`}
                  />
                </label>
              </div>
            )}
          </div>

          {/* Advance toggle */}
          <div className="md:col-span-2 flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container/50 px-gutter-md py-gutter-xs">
            <ToggleSwitch
              checked={form.advanceEnabled}
              onChange={(next) => onChange((p) => ({ ...p, advanceEnabled: next }))}
              label="Advance"
            />
            {form.advanceEnabled && (
              <label className="flex flex-col gap-gutter-xs pb-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Advance Amount
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.advanceAmount}
                  placeholder="0.00"
                  onChange={(e) => onChange((p) => ({ ...p, advanceAmount: e.target.value }))}
                  className={`${inputBase} bg-light-surface dark:bg-dark-surface tabular-nums text-right`}
                />
              </label>
            )}
          </div>

          {/* Balance (read-only) */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Balance (Trip + Halting − Advance)
            </span>
            <input
              type="text"
              value={formatINR(totals.balance)}
              readOnly
              className={`${readOnlyBase} tabular-nums text-right font-semibold`}
            />
          </label>

          {/* Total (calculated, editable) */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Total (editable)
              </span>
              {form.totalManuallyEdited && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({
                      ...p,
                      totalManuallyEdited: false,
                      totalOverride: '',
                    }))
                  }
                  className="font-label text-label-sm text-light-on-primary-container dark:text-primary hover:underline"
                >
                  Reset ({formatINR(totals.calculatedTotal)})
                </button>
              )}
            </div>
            <input
              type="text"
              inputMode="decimal"
              value={
                form.totalManuallyEdited
                  ? form.totalOverride
                  : String(totals.calculatedTotal)
              }
              onChange={(e) =>
                onChange((p) => ({
                  ...p,
                  totalManuallyEdited: true,
                  totalOverride: e.target.value,
                }))
              }
              className={`${inputBase} bg-light-surface-container/60 dark:bg-dark-surface-container-high/60 tabular-nums text-right font-bold`}
            />
          </div>
        </div>
      </section>
    </div>
  );
};
