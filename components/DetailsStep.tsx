import { useState } from "react";
import { flushSync } from "react-dom";
import { areas } from "@/data/areas";
import type { Details, Part, RoomType, Utilities } from "@/lib/types";
import { Title } from "./Title";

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
  otherDeposit: string;
};
type PartName = "security" | "advance" | "utilityDeposit" | "otherDeposit";
type NumberName = "rent" | "tenancyMonths" | PartName;

const PARTS: [PartName, string][] = [
  ["security", "Security deposit"],
  ["advance", "Advance rent"],
  ["utilityDeposit", "Utility deposit"],
  ["otherDeposit", "Card or key deposit"],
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

const amount = (value: string, unit: Unit) =>
  unit === "rm" ? `RM ${value}` : `${value} month${value === "1" ? "" : "s"}`;

// Blank gives null, bad input gives NaN.
function toNumber(value: string): number | null {
  const clean = value.replace(/rm|[\s,]/gi, "");
  if (!clean) return null;
  return /^(\d+(\.\d*)?|\.\d+)$/.test(clean) ? Number(clean) : NaN;
}

const TOO_MANY = "That is over 12 months.";

function findErrors(form: Form, units: Record<PartName, Unit>): Partial<Record<NumberName, string>> {
  const errors: Partial<Record<NumberName, string>> = {};
  const rent = toNumber(form.rent);
  if (Number.isNaN(rent)) errors.rent = "Enter a number.";
  else if (rent !== null && (rent < 50 || rent > 100000)) errors.rent = "Check this amount.";
  const months = toNumber(form.tenancyMonths);
  if (months !== null && !(Number.isInteger(months) && months >= 1 && months <= 120)) {
    errors.tenancyMonths = "Enter 1 to 120 months.";
  }
  for (const [name] of PARTS) {
    const value = toNumber(form[name]);
    if (Number.isNaN(value)) errors[name] = "Enter a number.";
    else if (value !== null && units[name] === "months" && value > 12) {
      errors[name] = TOO_MANY;
    }
  }
  return errors;
}

function Field({
  id,
  label,
  missing,
  error,
  fix,
  children,
}: {
  id: string;
  label: string;
  missing: boolean;
  error?: string;
  fix?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={`-ml-4 border-l-4 pl-3 ${missing ? "border-oak" : "border-transparent"}`}>
      <div className="mb-2 flex justify-between gap-2">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {missing && <span className="text-sm text-muted">Missing</span>}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-red">
          {error} {fix}
        </p>
      )}
    </div>
  );
}

function Choices<T extends string>({
  name,
  label,
  options,
  value,
  compact,
  onChange,
}: {
  name: string;
  label: string;
  options: [T, string][];
  value: T;
  compact?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset
      className={
        compact ? "shrink-0" : `-ml-4 border-l-4 pl-3 ${value === "unknown" ? "border-oak" : "border-transparent"}`
      }
    >
      <legend className={compact ? "sr-only" : "mb-2 font-semibold"}>{label}</legend>
      <div className="flex flex-wrap gap-x-2 gap-y-3 pb-1">
        {options.map(([option, text]) => (
          <label
            key={option}
            className="press flex min-h-12 items-center rounded-md border border-line bg-paper px-3 font-semibold has-checked:border-accentdark has-checked:bg-accent has-checked:text-white has-checked:[--side:#16303a]"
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
  saved: boolean;
  onBack: (details: Details) => void;
  onCheck: (details: Details) => void;
};

export function DetailsStep({ details, adText, saved, onBack, onCheck }: Props) {
  const [form, setForm] = useState<Form>({
    rent: show(details.rent),
    area: details.area ?? "",
    roomType: details.roomType,
    utilities: details.utilities,
    tenancyMonths: show(details.tenancyMonths),
    security: show(details.security?.value),
    advance: show(details.advance?.value),
    utilityDeposit: show(details.utilityDeposit?.value),
    otherDeposit: show(details.otherDeposit?.value),
  });
  const [units, setUnits] = useState<Record<PartName, Unit>>({
    security: details.security?.unit ?? "months",
    advance: details.advance?.unit ?? "months",
    utilityDeposit: details.utilityDeposit?.unit ?? "months",
    otherDeposit: details.otherDeposit?.unit ?? "rm",
  });
  const [submitted, setSubmitted] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const errors = submitted ? findErrors(form, units) : {};
  const valid = (name: NumberName) => Number.isFinite(toNumber(form[name]) ?? NaN);
  const filled = PARTS.filter(([name]) => valid(name)).map(
    ([name, label]) => `${label.split(" ")[0]} ${amount(form[name], units[name])}`,
  );
  if (valid("tenancyMonths")) filled.push(`${form.tenancyMonths} month tenancy`);
  // Many rooms have no card deposit, so a blank one does not count as missing.
  const missing = PARTS.length + 1 - filled.length - (valid("otherDeposit") ? 0 : 1);

  function set(change: Partial<Form>) {
    setForm({ ...form, ...change });
  }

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
      otherDeposit: part("otherDeposit"),
    };
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const found = findErrors(form, units);
    const order: NumberName[] = ["rent", "tenancyMonths", "security", "advance", "utilityDeposit", "otherDeposit"];
    const first = order.find((name) => found[name]);
    if (first && first !== "rent") flushSync(() => setMoreOpen(true));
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

  return (
    <form noValidate className="space-y-6 p-4 pt-6 sm:p-8" onSubmit={submit}>
      <div>
        <Title>Room details</Title>
        <p className="mt-2 text-muted">Fill in what you know. Leave the rest blank.</p>
      </div>
      <details className="rounded-md border border-line px-3 py-2.5">
        <summary className="font-semibold">Original ad</summary>
        <p className="mt-2 max-h-60 overflow-y-auto break-words whitespace-pre-wrap">{adText}</p>
      </details>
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

      <div className="rounded-md border border-line">
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls="deposits"
          className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left"
          onClick={() => setMoreOpen(!moreOpen)}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Deposits and tenancy</span>
            <span className="block text-sm text-muted">
              {[...filled, missing && `${missing} missing`].filter(Boolean).join(" · ")}
            </span>
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`size-5 shrink-0 text-accent transition-transform duration-150 motion-reduce:transition-none ${moreOpen ? "rotate-180" : ""}`}
          >
            <path d="M4 7.5l6 6 6-6" />
          </svg>
        </button>
        <div id="deposits" hidden={!moreOpen} className="grid gap-6 border-t border-line p-3 pl-4 sm:grid-cols-2">
          {PARTS.map(([name, label]) => (
            <Field
              key={name}
              id={name}
              label={label}
              missing={!form[name] && name !== "otherDeposit"}
              error={errors[name]}
              fix={
                errors[name] === TOO_MANY && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => setUnits((current) => ({ ...current, [name]: "rm" }))}
                  >
                    Use RM
                  </button>
                )
              }
            >
              <div className="flex flex-wrap gap-2">
                <div className="min-w-20 flex-1">{numberInput(name)}</div>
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
          <Field id="tenancyMonths" label="Tenancy (months)" missing={!form.tenancyMonths} error={errors.tenancyMonths}>
            {numberInput("tenancyMonths")}
          </Field>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" className="primary press">
          Show result
        </button>
        <button type="button" className="secondary press" onClick={() => onBack(getDetails())}>
          {saved ? "Cancel" : "Back to ad"}
        </button>
      </div>
    </form>
  );
}
