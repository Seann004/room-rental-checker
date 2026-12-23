import { useRef, useState } from "react";
import { bandSource } from "@/data/bands";
import { getCosts } from "@/lib/costs";
import { ITEMS, type Item, type Mention, type Mentions } from "@/lib/mentions";
import { getQuestions } from "@/lib/questions";
import type { PlaceHints } from "@/lib/place";
import type { Rule } from "@/lib/rules";
import type { Point } from "@/lib/stations";
import type { Details, PriceResult, RoomType, Warning } from "@/lib/types";
import type { WalkStatus } from "./Checker";
import { Commute } from "./Commute";
import { Drawer } from "./Drawer";
import { WalkPath } from "./Figures";
import { MessageLandlord } from "./MessageLandlord";
import { Nearby } from "./Nearby";
import { PinMap } from "./PinMap";
import { PowerCost } from "./PowerCost";
import { Title } from "./Title";
import { useViewingLine } from "./Viewing";

export const rm = (value: number) =>
  `RM\u00a0${value.toLocaleString("en-MY", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;

function RangeBar({ low, high, rent }: { low: number; high: number; rent: number }) {
  const start = Math.min(low, rent);
  const span = Math.max(high, rent) - start || 1;
  const at = (value: number) => 5 + ((value - start) / span) * 90;
  const label = Math.min(70, Math.max(30, at((low + high) / 2)));
  return (
    <div className="my-4" aria-hidden="true">
      <div className="relative h-14">
        <div className="absolute inset-x-0 top-9 h-4 rounded-sm bg-[#e6dccd] shadow-[inset_0_2px_3px_rgb(75_58_42/0.25)]" />
        <div
          className="absolute top-8 h-4 bg-oak shadow-[0_4px_0_#a5835c]"
          style={{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }}
        />
        <div className="absolute top-6 h-8 w-2 -translate-x-1/2 bg-[#463b32]" style={{ left: `${at(rent)}%` }} />
        <div
          className="sign absolute top-0 -translate-x-1/2 rounded-sm bg-ink px-2 text-base whitespace-nowrap text-white tabular-nums"
          style={{ left: `clamp(40px, ${at(rent)}%, calc(100% - 40px))` }}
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

function noPriceReason(roomType: RoomType, area: string) {
  return roomType === "unknown"
    ? "Pick a room type to compare."
    : `No guide yet for ${roomType} rooms${area ? ` in ${area}` : ""}.`;
}

function priceVerdict(price: PriceResult) {
  if (price.kind === "none") return "Not enough price data";
  if (price.kind === "guide") return `${{ below: "Below", within: "Within", above: "Above" }[price.position]} the usual range`;
  if (price.diff === 0) return "About the same as similar rooms";
  return `${rm(Math.abs(price.diff))} ${price.diff > 0 ? "above" : "below"} similar rooms`;
}

function Price({ price, rent, area, roomType }: { price: PriceResult; rent: number; area: string; roomType: RoomType }) {
  if (price.kind === "none") return <p>{noPriceReason(roomType, area)}</p>;
  return (
    <>
      <p className="font-semibold">{priceVerdict(price)}</p>
      <span className="sr-only">{`Range ${rm(price.low)} to ${rm(price.high)}. This room is ${rm(rent)}.`}</span>
      <RangeBar low={price.low} high={price.high} rent={rent} />
      {price.kind === "guide" ? (
        <p className="text-sm text-muted">
          Rough guide{price.basis && ` for ${price.basis}`}:{" "}
          <a className="link" href={price.source} target="_blank" rel="noreferrer">
            SPEEDHOME
          </a>
          , {price.date}
        </p>
      ) : (
        <p className="text-sm text-muted">
          {price.count} asking prices in {area}, {price.updated}
        </p>
      )}
    </>
  );
}

function CostRow({
  label,
  value,
  unknown = "Ask landlord",
  className = "",
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  unknown?: string;
  className?: string;
}) {
  return (
    <div className={`flex justify-between gap-4 py-2 ${className}`}>
      <dt>{label}</dt>
      <dd className="text-right font-semibold tabular-nums">
        {value === null ? unknown : typeof value === "number" ? rm(value) : value}
      </dd>
    </div>
  );
}

type WalkProps = {
  walk: WalkStatus;
  claimed: number | null;
  pin: Point | null;
  onRetry: () => void;
  onPin: (pin: Point | null) => void;
};

function WalkResult({ walk, claimed, pin, onRetry, onPin }: WalkProps) {
  const done = walk.state === "done" ? walk.walk : null;
  // Asks for a pin whenever the start is not an exact place.
  const urgent = !pin && (!done || done.precise === false || !!done.unchecked);
  const start = done?.start ?? (walk.state === "error" ? walk.start : undefined);
  return (
    <>
      <div aria-live="polite">
        {walk.state === "none" && <p>Add an area to see the walk.</p>}
        {walk.state === "loading" && <p className="animate-pulse motion-reduce:animate-none">Finding the walk...</p>}
        {walk.state === "error" && <p>{walk.message}</p>}
        {walk.state === "done" && walk.walk.unchecked && (
          <>
            <p className="font-semibold">
              The ad names {walk.walk.station}, {walk.walk.line}
            </p>
            <p className="text-sm text-muted">
              Only the area is known, so the walk is not checked. Put the condo or street in Area, or paste the
              map link from the ad.
            </p>
          </>
        )}
        {walk.state === "done" && !walk.walk.unchecked && (
          <>
            <p className="font-semibold">
              About {walk.walk.minutes} min to {walk.walk.station}, {walk.walk.line}
            </p>
            {walk.walk.named && (
              <p className="font-semibold">
                About {walk.walk.named.minutes} min to {walk.walk.named.station}, the station the ad names
              </p>
            )}
            {claimed !== null && (
              <WalkPath minutes={walk.walk.named?.minutes ?? walk.walk.minutes} claimed={claimed} />
            )}
            <p className="text-sm text-muted">
              {walk.walk.precise === false
                ? `Rough: from the middle of ${walk.walk.from}. Put the condo or street in Area for an exact walk.`
                : walk.walk.precise
                  ? `From ${walk.walk.from}`
                  : `From the map point for ${walk.walk.from}`}
            </p>
          </>
        )}
      </div>
      {walk.state === "error" && walk.retry && (
        <button type="button" className="secondary press mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
      {claimed !== null && <p className="mt-3 font-semibold">Ad says {claimed} min</p>}
      {walk.state !== "loading" && <PinMap pin={pin} start={start} urgent={urgent} onPin={onPin} />}
      {walk.state === "done" && (
        <p className="mt-3 text-sm text-muted">
          © openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors
        </p>
      )}
    </>
  );
}

function summaryWalk(walk: WalkStatus, claimed: number | null) {
  if (walk.state === "none") return "Add an area";
  if (walk.state === "loading") return "Finding...";
  if (walk.state === "error") return walk.far ? "None nearby" : walk.pathless ? "Path unclear" : "Not available";
  const { unchecked, station, precise, minutes, named } = walk.walk;
  if (unchecked) return `Near ${station}, not checked`;
  const claim = !named && claimed !== null && claimed !== minutes ? `, ad says ${claimed}` : "";
  return `${precise === false ? "Rough " : ""}${minutes} min walk${claim}`;
}

function walkPreview(walk: WalkStatus, claimed: number | null) {
  if (walk.state === "done" && walk.walk.unchecked) return `Not checked. The ad names ${walk.walk.station}`;
  if (walk.state === "done") {
    const { named, minutes, line, precise } = walk.walk;
    const text = named
      ? `${named.minutes} min to ${named.station}${claimed !== null ? `, ad says ${claimed}` : ""}`
      : claimed !== null
        ? `About ${minutes} min, ad says ${claimed}`
        : line;
    return precise === false ? `Rough: ${text}` : text;
  }
  const claim = claimed !== null ? `, ad says ${claimed} min` : "";
  if (walk.state === "loading") return `Finding the walk...${claim}`;
  if (walk.state === "none") return claimed !== null ? `Ad says ${claimed} min` : "Add an area first";
  if (walk.pathless) return `No clear path on the map${claim}`;
  return `${walk.far ? "No station within 45 min" : "Not available right now"}${claim}`;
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
      <MessageLandlord adText={adText} questions={questions} />
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="secondary press" onClick={() => copy(all)}>
          Copy all
        </button>
        <p aria-live="polite">{message}</p>
      </div>
      <ul className="mt-3 divide-y divide-edge border-y border-edge">
        {questions.map((question, index) => (
          <li
            key={question}
            className={`flex items-start justify-between gap-4 py-3 ${copied === question || copied === all ? "bg-sand" : ""}`}
          >
            <span>{question}</span>
            <button type="button" className="link min-h-11 shrink-0 -my-2.5 font-semibold" onClick={() => copy(question)}>
              {copied === question ? "Copied" : "Copy"}
              <span className="sr-only"> question {index + 1}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Summary({ rows }: { rows: [string, React.ReactNode, string?][] }) {
  return (
    <dl className="mx-4 divide-y divide-edge rounded-md border border-edge bg-sand px-4 sm:mx-8">
      {rows.map(([label, value, className = ""]) => (
        <div key={label} className="flex min-h-11 items-center justify-between gap-4 py-2">
          <dt className="text-muted">{label}</dt>
          <dd className={`text-right font-bold tabular-nums ${className}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type Props = {
  details: Details;
  price: PriceResult;
  warnings: Warning[];
  walk: WalkStatus;
  mentions: Mentions;
  rules: Rule[];
  hints: PlaceHints;
  onRetryWalk: () => void;
  onPin: (pin: Point | null) => void;
};

export function ReportStep({ details, price, warnings, walk, mentions, rules, hints, onRetryWalk, onPin }: Props) {
  const [commute, setCommute] = useState<string>();
  const [nearby, setNearby] = useState<string>();
  const rent = details.rent ?? 0;
  const area = details.area ?? "";
  const costs = getCosts(details);
  const noParts = costs.security === null && costs.advance === null && costs.utilityDeposit === null;
  const moveIn = noParts ? "Ask landlord" : `${costs.moveInPartial ? "At least " : ""}${rm(costs.moveIn)}`;
  const signs = `${warnings.length} warning ${warnings.length === 1 ? "sign" : "signs"}`;
  const mentioned = ITEMS.filter((item) => mentions[item].state !== "not mentioned").length;
  const walkLine = summaryWalk(walk, details.claimedWalkMin);
  const monthly = {
    yes: `${rm(rent)} a month, utilities included`,
    no: `${rm(rent)} + RM 100 to 250 utilities`,
    unknown: `${rm(rent)} a month, ask about utilities`,
  }[details.utilities];

  return (
    <>
      <div className="p-4 pt-6 sm:p-8">
        <Title>
          {rm(rent)} a month{details.area && ` in ${details.area}`}
        </Title>
      </div>
      <Summary
        rows={[
          ["Warnings", warnings.length ? signs : "None found in the ad", warnings.length ? "text-red" : ""],
          ["Price", priceVerdict(price)],
          ["Cash to move in", moveIn],
          ["Train", walkLine],
        ]}
      />
      {rules.length > 0 && (
        <ul aria-label="House rules" className="mx-4 mt-3 flex flex-wrap gap-2 sm:mx-8">
          {rules.map((rule) => (
            <li key={rule.label} title={`“${rule.phrase}”`} className="rounded-full border border-line px-3 py-1 text-sm font-semibold">
              {rule.label}
            </li>
          ))}
        </ul>
      )}
      <p className="mx-4 mt-2 mb-5 text-sm text-muted sm:mx-8">Only the ad was checked. View the room before you pay.</p>
      {warnings.length > 0 && (
        <section className="border-t border-edge px-4 py-5 sm:px-8">
          <h2 className="mb-3 text-xl leading-6">{signs}</h2>
          <ul className="space-y-3">
            {warnings.map((warning) => (
              <li key={warning.id} className="border-t-4 border-red bg-redtint p-4">
                <h3 className="font-bold text-red">{warning.title}</h3>
                <p>{warning.reason}</p>
                <p className="mt-1 text-sm font-semibold break-words">&ldquo;{warning.phrase}&rdquo;</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Drawer
        id="price"
        title="Price"
        preview={
          price.kind === "none"
            ? noPriceReason(details.roomType, area).slice(0, -1)
            : `${rm(price.low)} to ${rm(price.high)} for similar rooms`
        }
      >
        <Price price={price} rent={rent} area={area} roomType={details.roomType} />
      </Drawer>
      <Drawer id="costs" title="Costs" preview={monthly}>
        <dl className="divide-y divide-edge">
          <CostRow label="Rent every month" value={rent} />
          <CostRow label="Security deposit" value={costs.security} />
          <CostRow label="Advance rent" value={costs.advance} />
          <CostRow label="Utility deposit" value={costs.utilityDeposit} />
          <CostRow label={<span className="font-bold">To move in</span>} value={moveIn} />
          <CostRow label="Stamp duty (estimate, separate)" value={costs.stampDuty} unknown="Add tenancy length" />
        </dl>
        <p className="mt-3">
          {details.utilities === "yes" && "Utilities included"}
          {details.utilities === "no" && "+ RM 100 to 250 utilities"}
          {details.utilities === "unknown" && "Utilities: ask landlord. Can add RM 100 to 250."}
        </p>
        <div className="mt-6 empty:hidden">
          <PowerCost utilities={details.utilities} />
        </div>
      </Drawer>
      <Drawer id="walk" title="Walk to the train" preview={walkPreview(walk, details.claimedWalkMin)}>
        <WalkResult walk={walk} claimed={details.claimedWalkMin} pin={hints.pin} onRetry={onRetryWalk} onPin={onPin} />
      </Drawer>
      <Drawer id="commute" title="Commute" preview={commute ?? (details.area ? undefined : "Add an area first")}>
        <Commute area={details.area} hints={hints} onSummary={setCommute} />
      </Drawer>
      <Drawer id="nearby" title="Nearby" preview={nearby ?? (details.area ? undefined : "Add an area first")}>
        <Nearby area={details.area} hints={hints} onSummary={setNearby} />
      </Drawer>
      <Drawer id="ad" title="In the ad" preview={`${mentioned} of ${ITEMS.length} items mentioned`}>
        <InTheAd mentions={mentions} />
      </Drawer>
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
  nextLine?: string;
  onNext: () => void;
  onBack: () => void;
  onCompare: () => void;
  onReset: () => void;
};

export function ReportFooter({
  details,
  adText,
  roomKey,
  price,
  mentions,
  comparing,
  nextLine,
  onNext,
  onBack,
  onCompare,
  onReset,
}: FooterProps) {
  const viewing = useViewingLine(roomKey);
  const questions = getQuestions(details, mentions);
  return (
    <div className="sheet relative z-10 -mt-1">
      <Drawer
        id="questions"
        title="Ask the landlord"
        preview={`${questions.length} ${questions.length === 1 ? "question" : "questions"}. Copy or send on WhatsApp`}
      >
        <Questions questions={questions} adText={adText} />
      </Drawer>
      <section className="border-t border-edge px-4 py-5 sm:px-8">
        <h2 className="text-xl leading-6">Next steps</h2>
        <p className="text-muted">{nextLine ?? viewing ?? "Viewing checklist, agreement check, move-in photos"}</p>
        <button type="button" id="open-next" className="secondary press mt-3" onClick={onNext}>
          Open next steps
        </button>
      </section>
      <div className="border-t border-edge p-4 sm:p-8">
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
            Edit details
          </button>
        </div>
      </div>
    </div>
  );
}
