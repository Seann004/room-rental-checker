import { useRef, useState } from "react";
import { bandSource } from "@/data/bands";
import { getCosts } from "@/lib/costs";
import { ITEMS, type Item, type Mention, type Mentions } from "@/lib/mentions";
import { getQuestions } from "@/lib/questions";
import type { Details, PriceResult, RoomType, Warning } from "@/lib/types";
import type { WalkStatus } from "./Checker";
import { AgreementCheck } from "./AgreementCheck";
import { Commute } from "./Commute";
import { COST_TONES, CostStack, Cube, WalkPath } from "./Figures";
import { MessageLandlord } from "./MessageLandlord";
import { gsap, isStill, useGSAP, useReveal } from "./motion";
import { MoveInLog } from "./MoveInLog";
import { Nearby } from "./Nearby";
import { PowerCost } from "./PowerCost";
import type { Tone } from "./Solid";
import { Title } from "./Title";
import { Viewing } from "./Viewing";

export const rm = (value: number) =>
  `RM\u00a0${value.toLocaleString("en-MY", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;

function Section({
  title,
  className = "",
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`border-t border-edge p-4 py-6 first:border-t-0 sm:px-8 ${className}`}>
      <h2 className="mb-3 text-2xl leading-7">{title}</h2>
      {children}
    </section>
  );
}

function RangeBar({ low, high, rent }: { low: number; high: number; rent: number }) {
  const bar = useRef<HTMLDivElement>(null);
  const start = Math.min(low, rent);
  const span = Math.max(high, rent) - start || 1;
  const at = (value: number) => 5 + ((value - start) / span) * 90;
  useReveal(bar, () => {
    gsap.from(".marker", { x: -0.6 * bar.current!.offsetWidth * (at(rent) / 100), duration: 0.6, ease: "power3.out" });
  });
  const label = Math.min(70, Math.max(30, at((low + high) / 2)));
  return (
    <div ref={bar} className="my-6" aria-hidden="true">
      <div className="relative h-24">
        <div className="absolute inset-x-0 top-16 h-5 rounded-sm bg-[#e6dccd] shadow-[inset_0_2px_3px_rgb(75_58_42/0.25)]" />
        <div
          className="absolute top-14 h-5 bg-oak shadow-[0_6px_0_#a5835c]"
          style={{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }}
        />
        <div
          className="marker absolute top-8 h-9 w-2.5 -translate-x-1/2 bg-[#463b32]"
          style={{ left: `${at(rent)}%` }}
        />
        <div
          className="marker sign absolute top-0 -translate-x-1/2 rounded-sm bg-ink px-2.5 py-0.5 text-xl whitespace-nowrap text-white tabular-nums"
          style={{ left: `clamp(44px, ${at(rent)}%, calc(100% - 44px))` }}
        >
          {rm(rent)}
        </div>
      </div>
      <div className="relative h-5 text-sm font-semibold tabular-nums">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${label}%` }}>
          {rm(low)} to {rm(high)}
        </span>
      </div>
    </div>
  );
}

// Screen readers get the real value while the visible one counts up.
function CountUp({ value }: { value: number }) {
  const text = useRef<HTMLSpanElement>(null);
  useReveal(text, () => {
    const count = { value: value / 2 };
    gsap.to(count, {
      value,
      duration: 0.5,
      ease: "power2.out",
      onUpdate: () => {
        if (text.current) text.current.textContent = rm(count.value === value ? value : Math.round(count.value));
      },
    });
  });
  return (
    <>
      <span className="sr-only">{rm(value)}</span>
      <span ref={text} aria-hidden="true">
        {rm(value)}
      </span>
    </>
  );
}

function Price({ price, rent, area, roomType }: { price: PriceResult; rent: number; area: string; roomType: RoomType }) {
  if (price.kind === "none") {
    const reason =
      roomType === "unknown"
        ? "Pick a room type to compare."
        : `No guide yet for ${roomType} rooms${area ? ` in ${area}` : ""}.`;
    return (
      <>
        <p className="sign text-[34px] leading-9">Not enough data</p>
        <p className="mt-1 text-muted">{reason}</p>
      </>
    );
  }

  const bar = <RangeBar low={price.low} high={price.high} rent={rent} />;
  const range = (
    <span className="sr-only">{`Range ${rm(price.low)} to ${rm(price.high)}. This room is ${rm(rent)}.`}</span>
  );
  if (price.kind === "guide") {
    const position = { below: "Below", within: "Within", above: "Above" }[price.position];
    return (
      <>
        <p className="sign text-[34px] leading-9">{position} the rough guide</p>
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
      <p className="sign text-[34px] leading-9">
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

function CostRow({
  label,
  value,
  tone,
  unknown = "Ask landlord",
}: {
  label: string;
  value: number | null;
  tone?: Tone;
  unknown?: string;
}) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="flex items-center gap-2">
        {tone && <Cube tone={tone} />}
        {label}
      </dt>
      <dd className="text-right font-semibold tabular-nums">{value === null ? unknown : rm(value)}</dd>
    </div>
  );
}

function WalkResult({ walk, claimed, onRetry }: { walk: WalkStatus; claimed: number | null; onRetry: () => void }) {
  return (
    <>
      <div aria-live="polite">
        {walk.state === "none" && <p>Add an area to see the walk.</p>}
        {walk.state === "loading" && <p className="animate-pulse motion-reduce:animate-none">Finding the walk...</p>}
        {walk.state === "error" && <p>{walk.message}</p>}
        {walk.state === "done" && (
          <>
            <p className="sign text-[34px] leading-9">About {walk.walk.minutes} min</p>
            <WalkPath minutes={walk.walk.minutes} claimed={claimed} />
            <p className="font-semibold">
              {walk.walk.station}, {walk.walk.line}
            </p>
            <p className="text-sm text-muted">From the map point for {walk.walk.from}</p>
          </>
        )}
      </div>
      {walk.state === "error" && walk.retry && (
        <button type="button" className="secondary press mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
      {claimed !== null && (
        <p className="mt-3 flex items-center gap-2 font-semibold">
          {walk.state === "done" && <Cube tone={COST_TONES.advance} />}
          Ad says {claimed} min
        </p>
      )}
      {walk.state === "done" && (
        <p className="mt-3 text-sm text-muted">
          © openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors
        </p>
      )}
    </>
  );
}

const ITEM_NAMES: Record<Item, string> = {
  bed: "Bed",
  desk: "Desk",
  wardrobe: "Wardrobe",
  fan: "Fan",
  aircond: "Aircond",
  window: "Window",
  bathroom: "Private bathroom",
  kitchen: "Kitchen",
  utilities: "Utilities",
};

function MentionText({ mention }: { mention: Mention }) {
  if (mention.state === "not mentioned") return <span className="whitespace-nowrap text-muted">Not mentioned</span>;
  const quote = <>&ldquo;{mention.phrase}&rdquo;</>;
  if (mention.state === "stated") return <span className="font-semibold">{quote}</span>;
  return (
    <>
      <span className="block font-semibold">Ad says {mention.says}</span>
      {mention.phrase.toLowerCase() !== mention.says && <span className="block text-sm">{quote}</span>}
    </>
  );
}

const MARKS: Record<Mention["state"], string> = {
  stated: "bg-oak shadow-[0_3px_0_#a5835c]",
  excluded: "h-[3px]! bg-ink",
  "not mentioned": "border-2 border-dotted border-line",
};

function InTheAd({ mentions }: { mentions: Mentions }) {
  return (
    <dl className="divide-y divide-edge">
      {ITEMS.map((item) => (
        <div key={item} className="flex justify-between gap-4 py-2">
          <dt className="flex shrink-0 items-center gap-2.5 self-start">
            <span aria-hidden="true" className={`size-4 rounded-[3px] ${MARKS[mentions[item].state]}`} />
            {ITEM_NAMES[item]}
          </dt>
          <dd className="min-w-0 text-right break-words">
            <MentionText mention={mentions[item]} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Questions({ questions, adText }: { questions: string[]; adText: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const section = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (isStill()) return;
      const torn = (index: number) => copied === questions[index] || copied === questions.join("\n");
      gsap.to("li", {
        y: (index) => (torn(index) ? 22 : 0),
        rotation: (index) => (torn(index) ? (index % 2 ? -2.5 : 2.5) : 0),
        duration: 0.3,
        ease: "power2.out",
        overwrite: true,
      });
    },
    { scope: section, dependencies: [copied] },
  );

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
  const columns = questions.length < 5 || questions.length > 6 ? 4 : 3;
  return (
    <section ref={section}>
      <div className="sheet relative z-10 -mt-1 flex flex-wrap items-center gap-x-6 gap-y-3 border-b-2 border-dashed border-line p-4 pt-6 sm:p-8">
        <h2 className="mr-auto text-2xl leading-7">Ask the landlord</h2>
        <p aria-live="polite">{message}</p>
        <button type="button" className="secondary press" onClick={() => copy(all)}>
          Copy all questions
        </button>
        <div className="basis-full">
          <MessageLandlord adText={adText} questions={questions} />
        </div>
      </div>
      <ul
        className="grid gap-1.5 sm:grid-cols-(--strips)"
        style={{ "--strips": `repeat(${columns}, minmax(0, 1fr))` } as React.CSSProperties}
      >
        {questions.map((question) => (
          <li key={question}>
            <button
              type="button"
              data-copied={copied === question || copied === all}
              className="strip flex h-full min-h-12 w-full items-start justify-between gap-3 p-4 text-left font-semibold sm:flex-col"
              onClick={() => copy(question)}
            >
              {question}
              <span className="shrink-0 text-accent underline">{copied === question ? "Copied" : "Copy"}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Props = {
  details: Details;
  price: PriceResult;
  warnings: Warning[];
  walk: WalkStatus;
  mentions: Mentions;
  onRetryWalk: () => void;
};

export function ReportStep({ details, price, warnings, walk, mentions, onRetryWalk }: Props) {
  const rent = details.rent ?? 0;
  const costs = getCosts(details);
  const noParts = costs.security === null && costs.advance === null && costs.utilityDeposit === null;

  return (
    <>
      <div className="p-4 pt-6 sm:p-8">
        <Title>
          {rm(rent)} a month{details.area && ` in ${details.area}`}
        </Title>
      </div>
      <Section
        title={warnings.length ? `${warnings.length} warning ${warnings.length === 1 ? "sign" : "signs"}` : "Warnings"}
      >
        {warnings.length ? (
          <ul className="space-y-4">
            {warnings.map((warning) => (
              <li
                key={warning.id}
                className="border-t-4 border-red bg-redtint p-4 shadow-[0_8px_12px_-8px_rgb(75_58_42/0.45)]"
              >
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
      <Section title="Price">
        <Price price={price} rent={rent} area={details.area ?? ""} roomType={details.roomType} />
      </Section>
      <Section title="Costs">
        <div className="flex gap-4 sm:gap-10">
          <CostStack costs={costs} />
          <div className="min-w-0 flex-1 space-y-5">
            <div>
              <h3 className="font-semibold">To move in</h3>
              <p className="sign text-[34px] leading-9 tabular-nums">
                {noParts ? (
                  "Ask landlord"
                ) : (
                  <>
                    {costs.moveInPartial && "At least "}
                    <CountUp value={costs.moveIn} />
                  </>
                )}
              </p>
            </div>
            <div>
              <h3 className="font-semibold">Every month</h3>
              <p className="sign text-[34px] leading-9 tabular-nums">{rm(rent)}</p>
              <p>
                {details.utilities === "yes" && "Utilities included"}
                {details.utilities === "no" && "+ RM 100 to 250 utilities"}
                {details.utilities === "unknown" && "Utilities: ask landlord. Can add RM 100 to 250."}
              </p>
            </div>
          </div>
        </div>
        <dl className="mt-5 divide-y divide-edge">
          <CostRow label="Security deposit" value={costs.security} tone={COST_TONES.security} />
          <CostRow label="Advance rent" value={costs.advance} tone={COST_TONES.advance} />
          <CostRow label="Utility deposit" value={costs.utilityDeposit} tone={COST_TONES.utilityDeposit} />
          <CostRow label="Stamp duty (estimate, separate)" value={costs.stampDuty} unknown="Add tenancy length" />
        </dl>
        <div className="mt-6 empty:hidden">
          <PowerCost utilities={details.utilities} />
        </div>
      </Section>
      <Section title="Walk to the train">
        <WalkResult walk={walk} claimed={details.claimedWalkMin} onRetry={onRetryWalk} />
      </Section>
      <Section title="Commute">
        <Commute area={details.area} />
      </Section>
      <Section title="Nearby">
        <Nearby area={details.area} />
      </Section>
      <Section title="In the ad">
        <InTheAd mentions={mentions} />
      </Section>
    </>
  );
}

type FooterProps = {
  details: Details;
  adText: string;
  roomKey: string;
  roomName: string;
  price: PriceResult | null;
  mentions: Mentions;
  comparing: boolean;
  onBack: () => void;
  onCompare: () => void;
  onReset: () => void;
};

export function ReportFooter({
  details,
  adText,
  roomKey,
  roomName,
  price,
  mentions,
  comparing,
  onBack,
  onCompare,
  onReset,
}: FooterProps) {
  return (
    <>
      <Questions questions={getQuestions(details, mentions)} adText={adText} />
      <div className="sheet mt-9">
        <Section title="At the viewing">
          <Viewing roomKey={roomKey} roomName={roomName} />
        </Section>
        <Section title="The agreement">
          <AgreementCheck rent={details.rent} />
        </Section>
        <Section title="Moving in">
          <MoveInLog roomKey={roomKey} roomName={roomName} />
        </Section>
      </div>
      <div className="sheet mt-9 p-4 sm:p-8">
        <details className="text-sm">
          <summary className="font-semibold">About this check</summary>
          <ul className="mt-2 max-w-[65ch] list-disc space-y-1 pl-5">
            <li>
              The rough guide source names Shah Alam, Kajang and Puchong as outer. The other inner and outer areas are
              our own choice.
            </li>
            {price?.kind === "guide" && price.note && <li>{price.note}</li>}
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
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button type="button" className="primary press" onClick={onCompare}>
            {comparing ? "Back to comparison" : "Compare with another room"}
          </button>
          {!comparing && (
            <button type="button" className="secondary press" onClick={onReset}>
              Start over
            </button>
          )}
          <button type="button" className="secondary press" onClick={onBack}>
            {comparing ? "Change details" : "Back"}
          </button>
        </div>
      </div>
    </>
  );
}
