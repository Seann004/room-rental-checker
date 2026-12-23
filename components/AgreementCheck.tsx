import { useRef, useState } from "react";
import type { Agreement, FlagLevel } from "@/lib/agreement";
import { gsap, isStill, useGSAP } from "./motion";
import { Box, Face } from "./Solid";

const MAX_FILE = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/png", "image/jpeg"];

const rm = (value: number) =>
  `RM\u00a0${value.toLocaleString("en-MY", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;

const CARD: Record<FlagLevel, string> = {
  red: "border-red bg-redtint text-red",
  amber: "border-[#b7791f] bg-[#fbf1df] text-[#7f5212]",
  green: "border-accent bg-[#e7eff0] text-accent",
};

function Paper() {
  return (
    <svg aria-hidden="true" viewBox="-104 -22 192 132" className="h-20 shrink-0">
      <g opacity={0.2}>
        <Face axis="z" at={[0.25, 0.15, 0]} size={[2.2, 2.8]} fill="#4b3a2a" />
      </g>
      <Box at={[0, 0, 0]} size={[2.2, 2.8, 0.08]} tone={["#faf6ee", "#e6dccd", "#d6cab8"]} />
      <Face axis="z" at={[0.3, 0.3, 0.09]} size={[1.2, 0.16]} fill="#6b5d50" />
      {[0.7, 0.95, 1.2, 1.45, 1.7].map((y, index) => (
        <Face key={y} axis="z" at={[0.3, y, 0.09]} size={[index % 2 ? 1.3 : 1.6, 0.1]} fill="#c6b9a7" />
      ))}
      <Face axis="z" at={[0.3, 2.25, 0.09]} size={[0.8, 0.08]} fill="#857868" />
      <Box at={[1.45, 2.05, 0.09]} size={[0.45, 0.45, 0.14]} tone={["#c25b4a", "#a3352a", "#8a2c23"]} />
    </svg>
  );
}

function verdict(agreement: Agreement) {
  const count = (level: FlagLevel) => agreement.flags.filter((flag) => flag.level === level).length;
  const red = count("red");
  const amber = count("amber");
  if (red) return { text: `${red} red ${red === 1 ? "flag" : "flags"}`, tone: "text-red" };
  if (amber) return { text: `${amber} to ask about`, tone: "text-[#7f5212]" };
  return { text: "All clear", tone: "text-accent" };
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-md bg-sand p-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`sign text-2xl leading-7 tabular-nums ${value ? "" : "text-muted"}`}>{value ?? "?"}</dd>
    </div>
  );
}

function Result({ agreement, rent }: { agreement: Agreement; rent?: number | null }) {
  const scope = useRef<HTMLDivElement>(null);
  const { facts, flags, stampDuty } = agreement;
  const { text, tone } = verdict(agreement);
  const deposits = [facts.security, facts.utilityDeposit, facts.advance].filter((value) => value !== null);
  const days = (value: number | null) => (value === null ? null : `${value} ${value === 1 ? "day" : "days"}`);
  const chips = [
    facts.repairs !== "unclear" && `Repairs: ${facts.repairs}`,
    facts.autoRenewal === "yes" && "Renews itself",
    facts.rentIncrease === "yes" && "Rent can rise",
    facts.utilities === "yes" && "Utilities included",
    facts.utilities === "no" && "Utilities extra",
  ].filter(Boolean);

  useGSAP(
    () => {
      if (isStill()) return;
      gsap.from(".flag", { y: 16, opacity: 0, duration: 0.35, stagger: 0.06, ease: "power2.out" });
    },
    { scope },
  );

  return (
    <div ref={scope} className="space-y-5">
      <p className={`sign text-[34px] leading-9 ${tone}`} role="status">
        {text}
      </p>
      {!!rent && !!facts.rent && facts.rent !== rent && (
        <p className="inline-block rounded-sm border-l-4 border-[#b7791f] bg-[#fbf1df] px-3 py-1 font-semibold text-[#7f5212]">
          Agreement says {rm(facts.rent)}, ad said {rm(rent)}
        </p>
      )}
      {!!flags.length && (
        <ul className="space-y-3">
          {flags.map((flag) => (
            <li
              key={flag.title}
              className={`flag border-t-4 p-4 shadow-[0_8px_12px_-8px_rgb(75_58_42/0.45)] ${CARD[flag.level]}`}
            >
              <h3 className="font-bold">
                <span className="sr-only">{flag.level}: </span>
                {flag.title}
              </h3>
              {flag.quote && (
                <p className="mt-1 text-sm font-semibold break-words text-ink">&ldquo;{flag.quote}&rdquo;</p>
              )}
              {flag.why && <p className="text-ink">{flag.why}</p>}
              {flag.ask && (
                <p className="mt-2 flex gap-2 font-semibold text-accent">
                  <span aria-hidden="true">→</span>
                  <span>
                    <span className="sr-only">Ask for: </span>
                    {flag.ask}
                  </span>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Fact label="Rent" value={facts.rent ? rm(facts.rent) : null} />
        <Fact label="Deposits" value={deposits.length ? rm(deposits.reduce((sum, value) => sum + value, 0)) : null} />
        <Fact label="Months" value={facts.tenancyMonths ? String(facts.tenancyMonths) : null} />
        <Fact label="Refund in" value={days(facts.refundDays)} />
        <Fact label="Notice" value={days(facts.noticeDays)} />
        <Fact label="Stamp duty" value={stampDuty ? rm(stampDuty) : null} />
      </dl>
      {!!chips.length && (
        <ul className="flex flex-wrap gap-2 text-sm font-semibold">
          {chips.map((chip) => (
            <li key={String(chip)} className="rounded-sm border border-edge bg-paper px-2.5 py-1">
              {chip}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted">Not legal advice.</p>
    </div>
  );
}

export function AgreementCheck({ rent }: { rent?: number | null }) {
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const request = useRef(0);

  async function check(file: File | undefined) {
    if (!file || reading) return;
    if (!TYPES.includes(file.type) || file.size > MAX_FILE) return setError("Use a PDF, PNG or JPG under 10 MB.");
    const id = ++request.current;
    setReading(true);
    setError("");
    let problem = "";
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/agreement", { method: "POST", body: form });
      const body = await response.json();
      if (id !== request.current) return;
      if (response.ok) setAgreement(body);
      else problem = body.error.message;
    } catch {
      problem = "Could not connect. Check your internet and try again.";
    }
    if (id !== request.current) return;
    setError(problem);
    setReading(false);
  }

  if (agreement) {
    return (
      <div className="space-y-4">
        <Result agreement={agreement} rent={rent} />
        <button type="button" className="secondary press" onClick={() => setAgreement(null)}>
          Check another
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label
        aria-busy={reading}
        className={`press flex min-h-28 items-center justify-center gap-5 rounded-md border bg-paper p-3 font-semibold text-accent ${
          dragging ? "border-accent border-dashed bg-sand" : "border-line"
        } ${reading ? "animate-pulse motion-reduce:animate-none" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          check(event.dataTransfer.files[0]);
        }}
      >
        <Paper />
        <span>
          {reading ? "Reading the agreement..." : "Check the agreement"}
          <span className="block text-sm font-normal text-muted">PDF or photo</span>
        </span>
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          className="sr-only"
          disabled={reading}
          aria-describedby="agreement-error"
          onChange={(event) => {
            check(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      <p id="agreement-error" role="alert" className="font-semibold text-red empty:hidden">
        {error}
      </p>
      <p className="text-sm text-muted">Google Gemini reads the file. Not legal advice.</p>
    </div>
  );
}
