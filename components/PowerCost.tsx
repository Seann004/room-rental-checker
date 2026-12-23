import { useId, useState } from "react";
import { tariff } from "@/data/tariff";
import { estimatePower, type PowerInput } from "@/lib/power";
import { rm } from "./ReportStep";

const KEY = "room-checker:power:v1";
const GUIDE = { low: 100, high: 250 };
const START: PowerInput = { aircondHours: 8, housemates: 4 };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(value)));

function load(): PowerInput {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!Number.isFinite(saved?.aircondHours) || !Number.isFinite(saved?.housemates)) return START;
    return { aircondHours: clamp(saved.aircondHours, 0, 12), housemates: clamp(saved.housemates, 1, 8) };
  } catch {
    return START;
  }
}

// Shown only after the user checks an ad, so reading storage on first render is safe.
export function PowerCost({ utilities }: { utilities: "yes" | "no" | "unknown" }) {
  const [input, setInput] = useState(() => (typeof window === "undefined" ? START : load()));
  const id = useId();

  function update(change: Partial<PowerInput>) {
    const next = { ...input, ...change };
    setInput(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }

  if (utilities === "yes") return null;

  const cost = estimatePower(input);
  const max = Math.max(300, cost.high);
  const at = (value: number) => `${(value / max) * 100}%`;
  const people = (change: number) => update({ housemates: clamp(input.housemates + change, 1, 8) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <label className="min-w-48 flex-1">
          <span className="flex items-baseline justify-between font-semibold">
            Aircond a night
            <span className="sign text-[34px] leading-9 tabular-nums">{input.aircondHours} h</span>
          </span>
          <input
            type="range"
            min={0}
            max={12}
            value={input.aircondHours}
            onChange={(event) => update({ aircondHours: Number(event.target.value) })}
            className="h-11 w-full accent-accent"
          />
        </label>
        <div>
          <span className="block font-semibold" id={id}>
            Sharing the bill
          </span>
          <div role="group" aria-labelledby={id} className="flex items-center gap-2">
            <button
              type="button"
              className="secondary press size-12"
              aria-label="Fewer people"
              disabled={input.housemates <= 1}
              onClick={() => people(-1)}
            >
              −
            </button>
            <span className="sign w-10 text-center text-[34px] leading-9 tabular-nums" aria-live="polite">
              {input.housemates}
            </span>
            <button
              type="button"
              className="secondary press size-12"
              aria-label="More people"
              disabled={input.housemates >= 8}
              onClick={() => people(1)}
            >
              +
            </button>
          </div>
        </div>
      </div>
      <p className="sign text-[34px] leading-9 tabular-nums" aria-live="polite">
        ≈ {rm(cost.rm)} a month
      </p>
      <div aria-hidden="true">
        <div className="relative h-3 rounded-sm bg-[#e6dccd] shadow-[inset_0_2px_3px_rgb(75_58_42/0.25)]">
          <div
            className="absolute inset-y-0 border-x-2 border-dotted border-line"
            style={{ left: at(GUIDE.low), width: `${((GUIDE.high - GUIDE.low) / max) * 100}%` }}
          />
          <div
            className="absolute inset-y-0 bg-oak/60 transition-all duration-300"
            style={{ left: at(cost.low), width: `${((cost.high - cost.low) / max) * 100}%` }}
          />
          <div
            className="absolute -inset-y-1.5 w-1.5 -translate-x-1/2 bg-ink transition-all duration-300"
            style={{ left: at(cost.rm) }}
          />
        </div>
        <div className="relative mt-1 h-5 text-sm text-muted tabular-nums">
          <span
            className="absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: at((GUIDE.low + GUIDE.high) / 2) }}
          >
            Guide {rm(GUIDE.low)} to {rm(GUIDE.high)}
          </span>
        </div>
      </div>
      <p className="sr-only">
        Range {rm(cost.low)} to {rm(cost.high)}. Guide {rm(GUIDE.low)} to {rm(GUIDE.high)}.
      </p>
      <p className="text-sm text-muted">
        <a className="link" href={tariff.url} target="_blank" rel="noreferrer">
          TNB tariff
        </a>
        , {tariff.date}
      </p>
    </div>
  );
}
