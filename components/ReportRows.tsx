// Rows taken off the result page to keep it short. Nothing shows them now.
// To bring one back, render <ReportRows> or a single Drawer from it in ReportStep.
import { useRef, useState } from "react";
import { ITEMS, type Item, type Mention, type Mentions } from "@/lib/mentions";
import type { PlaceHints } from "@/lib/place";
import type { Point } from "@/lib/stations";
import type { Details, PriceResult, RoomType } from "@/lib/types";
import type { WalkStatus } from "./Checker";
import { Commute } from "./Commute";
import { Drawer } from "./Drawer";
import { WalkPath } from "./Figures";
import { Nearby } from "./Nearby";
import { PinMap } from "./PinMap";
import { PowerCost } from "./PowerCost";
import { rm } from "./ReportStep";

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

function noPriceReason(rent: number | null, roomType: RoomType, area: string) {
  if (!rent) return "The ad does not state the rent.";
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

function Price({ price, rent, area, roomType }: { price: PriceResult; rent: number | null; area: string; roomType: RoomType }) {
  if (price.kind === "none" || !rent) return <p>{noPriceReason(rent, roomType, area)}</p>;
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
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

type Props = {
  details: Details;
  price: PriceResult;
  walk: WalkStatus;
  mentions: Mentions;
  hints: PlaceHints;
  questions: string[];
  onRetryWalk: () => void;
  onPin: (pin: Point | null) => void;
};

export function ReportRows({ details, price, walk, mentions, hints, questions, onRetryWalk, onPin }: Props) {
  const [commute, setCommute] = useState<string>();
  const [nearby, setNearby] = useState<string>();
  const { rent } = details;
  const area = details.area ?? "";
  const mentioned = ITEMS.filter((item) => mentions[item].state !== "not mentioned").length;
  return (
    <>
      <Drawer id="questions" title="Questions to ask" preview={`${questions.length} questions, all in the message`}>
        <Questions questions={questions} />
      </Drawer>
      <Drawer
        id="price"
        title="Price"
        preview={
          price.kind === "none"
            ? noPriceReason(rent, details.roomType, area).slice(0, -1)
            : `${rm(price.low)} to ${rm(price.high)} for similar rooms`
        }
      >
        <Price price={price} rent={rent} area={area} roomType={details.roomType} />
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
      <Drawer id="power" title="Electricity">
        <PowerCost utilities={details.utilities} />
      </Drawer>
    </>
  );
}
