import { useState } from "react";
import { areas } from "@/data/areas";
import type { Details, Part, RoomType, Utilities } from "@/lib/types";
import { Banner } from "./Banner";

type Unit = "months" | "rm";
type Form = {
  rent: string;
  area: string;
  roomType: RoomType;
  utilities: Utilities;
  tenancyMonths: string;
  security: string;
  advance: string;
  utilityDeposit: string;
};
type PartName = "security" | "advance" | "utilityDeposit";
type NumberName = "rent" | "tenancyMonths" | PartName;

const PARTS: [PartName, string][] = [
  ["security", "Security deposit"],
  ["advance", "Advance rent"],
  ["utilityDeposit", "Utility deposit"],
];
const ROOM_TYPES: [RoomType, string][] = [
  ["single", "Single"],
  ["medium", "Medium"],
  ["master", "Master"],
  ["studio", "Studio"],
  ["unknown", "Not sure"],
];
const UTILITIES: [Utilities, string][] = [
  ["yes", "Yes"],
  ["no", "No"],
  ["unknown", "Not sure"],
];

const show = (value: number | null | undefined) => (value == null ? "" : String(value));

// Blank gives null, bad input gives NaN.
function toNumber(value: string): number | null {
  const clean = value.replace(/rm|[\s,]/gi, "");
  if (!clean) return null;
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : NaN;
}

function findErrors(form: Form): Partial<Record<NumberName, string>> {
  const errors: Partial<Record<NumberName, string>> = {};
  const rent = toNumber(form.rent);
  if (!rent) errors.rent = "Enter the monthly rent to continue.";
  else if (rent > 100000) errors.rent = "Check this amount.";
  const months = toNumber(form.tenancyMonths);
  if (months !== null && !(Number.isInteger(months) && months >= 1 && months <= 120)) {
    errors.tenancyMonths = "Enter 1 to 120 months.";
  }
  for (const [name] of PARTS) {
    if (Number.isNaN(toNumber(form[name]))) errors[name] = "Enter a number.";
  }
  return errors;
}

function Field({ id, label, missing, error, children }: {
  id: string;
  label: string;
  missing: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`-ml-4 border-l-4 pl-3 ${missing ? "border-banner" : "border-transparent"}`}>
      <div className="mb-2 flex justify-between gap-2">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {missing && <span className="text-sm text-muted">Missing</span>}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-red">
          {error}
        </p>
      )}
    </div>
  );
}

function Choices<T extends string>({ name, label, options, value, compact, onChange }: {
  name: string;
  label: string;
  options: [T, string][];
  value: T;
  compact?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className={compact ? "shrink-0" : `-ml-4 border-l-4 pl-3 ${value === "unknown" ? "border-banner" : "border-transparent"}`}>
      <legend className={compact ? "sr-only" : "mb-2 font-semibold"}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, text]) => (
          <label
            key={option}
            className="flex min-h-12 items-center rounded-md border border-line px-3 has-checked:border-blue has-checked:bg-blue has-checked:font-semibold has-checked:text-white"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Props = {
  details: Details;
  adText: string;
  onBack: (details: Details) => void;
  onCheck: (details: Details) => void;
};

export function DetailsStep({ details, adText, onBack, onCheck }: Props) {
  const [form, setForm] = useState<Form>({
    rent: show(details.rent),
    area: details.area ?? "",
    roomType: details.roomType,
    utilities: details.utilities,
    tenancyMonths: show(details.tenancyMonths),
    security: show(details.security?.value),
    advance: show(details.advance?.value),
    utilityDeposit: show(details.utilityDeposit?.value),
  });
  const [units, setUnits] = useState<Record<PartName, Unit>>({
    security: details.security?.unit ?? "months",
    advance: details.advance?.unit ?? "months",
    utilityDeposit: details.utilityDeposit?.unit ?? "months",
  });
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? findErrors(form) : {};

  const set = (change: Partial<Form>) => setForm((current) => ({ ...current, ...change }));

  function getDetails(): Details {
    const number = (name: NumberName) => toNumber(form[name]) || null;
    const part = (name: PartName): Part => {
      const value = toNumber(form[name]);
      return value === null || Number.isNaN(value) ? null : { value, unit: units[name] };
    };
    return {
      ...details,
      rent: number("rent"),
      area: form.area.trim() || null,
      roomType: form.roomType,
      utilities: form.utilities,
      tenancyMonths: number("tenancyMonths"),
      security: part("security"),
      advance: part("advance"),
      utilityDeposit: part("utilityDeposit"),
    };
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const found = findErrors(form);
    const order: NumberName[] = ["rent", "tenancyMonths", "security", "advance", "utilityDeposit"];
    const first = order.find((name) => found[name]);
    if (first) document.getElementById(first)?.focus();
    else onCheck(getDetails());
  }

  const numberInput = (name: NumberName) => (
    <input
      id={name}
      className="field tabular-nums"
      inputMode="decimal"
      autoComplete="off"
      maxLength={10}
      value={form[name]}
      aria-invalid={!!errors[name]}
      aria-describedby={errors[name] ? `${name}-error` : undefined}
      onChange={(event) => set({ [name]: event.target.value })}
    />
  );

  const ad = <p className="max-h-[60vh] overflow-y-auto break-words whitespace-pre-wrap">{adText}</p>;

  return (
    <form noValidate className="border border-ink bg-paper" onSubmit={submit}>
      <Banner>Check these details</Banner>
      <div className="grid gap-8 p-4 sm:p-8 lg:grid-cols-12">
        <details className="border border-line p-3 lg:hidden">
          <summary className="font-semibold">Original ad</summary>
          <div className="mt-3">{ad}</div>
        </details>
        <section className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-6">
            <h2 className="mb-2 text-2xl">Original ad</h2>
            {ad}
          </div>
        </section>

        <div className="space-y-6 lg:col-span-7">
          <div className="grid gap-6 sm:grid-cols-2">
            <Field id="rent" label="Monthly rent (RM)" missing={!form.rent} error={errors.rent}>
              {numberInput("rent")}
            </Field>
            <Field id="area" label="Area" missing={!form.area}>
              <input
                id="area"
                className="field"
                list="areas"
                autoComplete="off"
                maxLength={100}
                value={form.area}
                onChange={(event) => set({ area: event.target.value })}
              />
              <datalist id="areas">
                {areas.map(({ name }) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
          </div>

          <Choices
            name="roomType"
            label="Room type"
            options={ROOM_TYPES}
            value={form.roomType}
            onChange={(roomType) => set({ roomType })}
          />
          <Choices
            name="utilities"
            label="Utilities included"
            options={UTILITIES}
            value={form.utilities}
            onChange={(utilities) => set({ utilities })}
          />

          <div className="grid gap-6 sm:grid-cols-2">
            {PARTS.map(([name, label]) => (
              <Field key={name} id={name} label={label} missing={!form[name]} error={errors[name]}>
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">{numberInput(name)}</div>
                  <Choices<Unit>
                    compact
                    name={`${name}-unit`}
                    label={`${label} unit`}
                    options={[
                      ["months", "months"],
                      ["rm", "RM"],
                    ]}
                    value={units[name]}
                    onChange={(unit) => setUnits((current) => ({ ...current, [name]: unit }))}
                  />
                </div>
              </Field>
            ))}
            <Field
              id="tenancyMonths"
              label="Tenancy (months)"
              missing={!form.tenancyMonths}
              error={errors.tenancyMonths}
            >
              {numberInput("tenancyMonths")}
            </Field>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="submit" className="primary">
              Check this room
            </button>
            <button type="button" className="secondary" onClick={() => onBack(getDetails())}>
              Back to ad
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
