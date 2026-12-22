import { useRef, useState } from "react";
import listings from "@/data/listings.json";
import { bandSource } from "@/data/bands";
import { getCosts } from "@/lib/costs";
import { comparePrice } from "@/lib/price";
import { getQuestions } from "@/lib/questions";
import type { Details, Listing, PriceResult } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { Banner } from "./Banner";
import type { WalkStatus } from "./Checker";

const rm = (value: number) =>
  `RM\u00a0${value.toLocaleString("en-MY", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;

function Section({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`border-t border-ink p-4 sm:px-8 sm:py-6 ${className}`}>
      <h2 className="mb-4 text-2xl leading-7">{title}</h2>
      {children}
    </section>
  );
}

function RangeBar({ low, high, rent }: { low: number; high: number; rent: number }) {
  const start = Math.min(low, rent);
  const span = Math.max(high, rent) - start || 1;
  const at = (value: number) => 5 + ((value - start) / span) * 90;
  const label = Math.min(70, Math.max(30, at((low + high) / 2)));
  return (
    <div className="my-6" aria-hidden="true">
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-4 h-2 border border-line bg-paper" />
        <div className="absolute top-4 h-2 bg-blue" style={{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }} />
        <div className="absolute top-0 h-10 w-2 -translate-x-1/2 border border-ink bg-banner" style={{ left: `${at(rent)}%` }} />
      </div>
      <div className="relative h-5 text-sm font-semibold tabular-nums">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${label}%` }}>
          {rm(low)} to {rm(high)}
        </span>
      </div>
    </div>
  );
}

function Price({ price, rent, area }: { price: PriceResult; rent: number; area: string }) {
  if (price.kind === "none") return <p className="sign text-[32px] leading-9">Not enough data</p>;

  const bar = <RangeBar low={price.low} high={price.high} rent={rent} />;
  const range = <span className="sr-only">{`Range ${rm(price.low)} to ${rm(price.high)}. This room is ${rm(rent)}.`}</span>;
  if (price.kind === "guide") {
    const position = { below: "Below", within: "Within", above: "Above" }[price.position];
    return (
      <>
        <p className="sign text-[32px] leading-9">{position} the rough guide</p>
        {range}
        {bar}
        <p className="text-sm text-muted">
          Rough guide:{" "}
          <a className="link" href={price.source} target="_blank" rel="noreferrer">
            SPEEDHOME
          </a>
          , {price.date}
        </p>
      </>
    );
  }
  return (
    <>
      <p className="sign text-[32px] leading-9">
        {price.diff === 0
          ? "About the same as similar rooms"
          : `${rm(Math.abs(price.diff))} ${price.diff > 0 ? "above" : "below"} similar rooms`}
      </p>
      {range}
      {bar}
      <p className="text-sm text-muted">
        {price.count} asking prices in {area}, {price.updated}
      </p>
    </>
  );
}

function CostRow({ label, value, unknown = "Ask landlord" }: { label: string; value: number | null; unknown?: string }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt>{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value === null ? unknown : rm(value)}</dd>
    </div>
  );
}

function WalkResult({ walk, claimed, onRetry }: { walk: WalkStatus; claimed: number | null; onRetry: () => void }) {
  return (
    <>
      <div aria-live="polite">
        {walk.state === "none" && <p>Add an area to see the walk.</p>}
        {walk.state === "loading" && <p>Finding the walk...</p>}
        {walk.state === "error" && <p>{walk.message}</p>}
        {walk.state === "done" && (
          <>
            <p className="sign text-[32px] leading-9">About {walk.walk.minutes} min</p>
            <p className="font-semibold">
              {walk.walk.station}, {walk.walk.line}
            </p>
            <p className="text-sm text-muted">From the map point for {walk.walk.from}</p>
          </>
        )}
      </div>
      {walk.state === "error" && walk.retry && (
        <button type="button" className="secondary mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
      {claimed !== null && <p className="mt-3 font-semibold">Ad says {claimed} min</p>}
      {walk.state === "done" && (
        <p className="mt-3 text-sm text-muted">© openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors</p>
      )}
    </>
  );
}

function Questions({ questions }: { questions: string[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy(text: string) {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setMessage("Copied.");
    } catch {
      setCopied(null);
      setMessage("Could not copy. Select the text instead.");
    }
    timer.current = setTimeout(() => {
      setCopied(null);
      setMessage("");
    }, 2000);
  }

  const all = questions.join("\n");
  return (
    <>
      <ul className="grid border-t border-l border-dashed border-ink md:grid-cols-3">
        {questions.map((question) => (
          <li
            key={question}
            className={`border-r border-b border-dashed border-ink ${copied === question || copied === all ? "bg-banner" : ""}`}
          >
            <button
              type="button"
              className="flex h-full min-h-12 w-full cursor-pointer items-start justify-between gap-4 p-4 text-left font-semibold"
              onClick={() => copy(question)}
            >
              {question}
              <span className="shrink-0 text-blue underline">{copied === question ? "Copied" : "Copy"}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" className="secondary" onClick={() => copy(all)}>
          Copy all questions
        </button>
        <p aria-live="polite">{message}</p>
      </div>
    </>
  );
}

type Props = {
  details: Details;
  adText: string;
  walk: WalkStatus;
  onRetryWalk: () => void;
  onBack: () => void;
  onReset: () => void;
};

export function ReportStep({ details, adText, walk, onRetryWalk, onBack, onReset }: Props) {
  const rent = details.rent ?? 0;
  const price = comparePrice(details, listings as Listing[]);
  const costs = getCosts(details);
  const warnings = findWarnings(adText, details, price);
  const noParts = costs.security === null && costs.advance === null && costs.utilityDeposit === null;

  return (
    <>
      <div className="border border-ink bg-paper">
        <Banner>
          {rm(rent)} a month{details.area && ` in ${details.area}`}
        </Banner>
        <div className="-mt-px flex flex-col lg:grid lg:grid-cols-12 lg:items-start">
          <div className="contents lg:col-span-7 lg:block">
            <Section title="Price" className="order-2">
              <Price price={price} rent={rent} area={details.area ?? ""} />
            </Section>
            <Section title="Costs" className="order-3">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="font-semibold">To move in</h3>
                  <p className="sign text-[32px] leading-9 tabular-nums">
                    {noParts ? "Ask landlord" : `${costs.moveInPartial ? "At least " : ""}${rm(costs.moveIn)}`}
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold">Every month</h3>
                  <p className="sign text-[32px] leading-9 tabular-nums">{rm(rent)}</p>
                  <p>
                    {details.utilities === "yes" && "Utilities included"}
                    {details.utilities === "no" && "+ RM 100 to 250 utilities"}
                    {details.utilities === "unknown" && "Utilities: ask landlord. Can add RM 100 to 250."}
                  </p>
                </div>
              </div>
              <dl className="mt-4 divide-y divide-line">
                <CostRow label="Security deposit" value={costs.security} />
                <CostRow label="Advance rent" value={costs.advance} />
                <CostRow label="Utility deposit" value={costs.utilityDeposit} />
                <CostRow label="Stamp duty (estimate, separate)" value={costs.stampDuty} unknown="Length needed" />
              </dl>
            </Section>
          </div>
          <div className="contents lg:col-span-5 lg:block lg:h-full lg:border-l lg:border-ink">
            <Section
              title={warnings.length ? `${warnings.length} warning ${warnings.length === 1 ? "sign" : "signs"}` : "Warnings"}
              className="order-1"
            >
              {warnings.length ? (
                <ul className="space-y-3">
                  {warnings.map((warning) => (
                    <li key={warning.id} className="border-l-4 border-red bg-redtint p-3">
                      <h3 className="font-bold text-red">{warning.title}</h3>
                      <p>{warning.reason}</p>
                      <p className="mt-1 text-sm font-semibold break-words">&ldquo;{warning.phrase}&rdquo;</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <p className="font-semibold">No warning signs found</p>
                  <p>Only the ad was checked. View the room before you pay.</p>
                </>
              )}
            </Section>
            <Section title="Walk to the train" className="order-4">
              <WalkResult walk={walk} claimed={details.claimedWalkMin} onRetry={onRetryWalk} />
            </Section>
          </div>
        </div>
        <Section title="Ask the landlord">
          <Questions questions={getQuestions(details)} />
        </Section>
        <details className="border-t border-ink px-4 py-3 text-sm sm:px-8">
          <summary className="font-semibold">About this check</summary>
          <ul className="mt-2 max-w-[65ch] list-disc space-y-1 pl-5">
            <li>The rough guide source names Shah Alam, Kajang and Puchong as outer. The other inner and outer areas are our own choice.</li>
            {price.kind === "guide" && price.note && <li>{price.note}</li>}
            <li>
              The rough guide and the RM 100 to 250 for utilities come from{" "}
              <a className="link" href={bandSource.url} target="_blank" rel="noreferrer">
                one rental company
              </a>
              , {bandSource.date}.
            </li>
            <li>KTM and the LRT Shah Alam Line are not covered.</li>
          </ul>
        </details>
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" className="primary" onClick={onReset}>
          Check another room
        </button>
        <button type="button" className="secondary" onClick={onBack}>
          Back
        </button>
      </div>
    </>
  );
}
