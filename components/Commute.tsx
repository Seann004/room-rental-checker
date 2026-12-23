import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NO_HINTS, type PlaceHints } from "@/lib/place";
import type { Journey, Leg } from "@/lib/transit";
import { gsap, useReveal } from "./motion";
import { usePost, type Status } from "./Nearby";

const KEY = "room-checker:destination:v1";
const listeners = new Set<() => void>();
let memory: string | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readDestination() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function saveDestination(value: string) {
  memory = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {}
  listeners.forEach((listener) => listener());
}

const LINES: Record<string, [colour: string, text: string]> = {
  "LRT Kelana Jaya Line": ["#E0115F", "#fff"],
  "LRT Ampang Line": ["#E57200", "#fff"],
  "LRT Sri Petaling Line": ["#76232F", "#fff"],
  "MRT Kajang Line": ["#047940", "#fff"],
  "MRT Putrajaya Line": ["#FFCD00", "#2b241e"],
  "KL Monorail Line": ["#84BD00", "#2b241e"],
};

const shortLine = (line: string) => line.replace(/^(LRT|MRT|KL) | Line$/g, "");

function legStyle(leg: Leg): React.CSSProperties {
  const [background, color] = (leg.line && LINES[leg.line]) || ["#2f5563", "#fff"];
  return leg.kind === "walk"
    ? { background: "#c9a67d", color: "#2b241e", boxShadow: "0 3px 0 #a5835c" }
    : { background, color, boxShadow: "0 3px 0 rgb(43 36 30 / 0.35)" };
}

function Pin() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0">
      <path d="M12 23C12 23 4 14.5 4 9A8 8 0 0 1 20 9C20 14.5 12 23 12 23Z" fill="#a3352a" />
      <circle cx="12" cy="9" r="3" fill="#fcfaf7" />
    </svg>
  );
}

function Strip({ legs }: { legs: Leg[] | null }) {
  const strip = useRef<HTMLDivElement>(null);
  useReveal(strip, () => {
    gsap.from(".leg", { scaleX: 0, transformOrigin: "left", duration: 0.35, stagger: 0.15, ease: "power2.out" });
  });
  return (
    <div
      ref={strip}
      aria-hidden="true"
      className={`my-4 flex h-9 gap-1 ${legs ? "" : "animate-pulse motion-reduce:animate-none"}`}
    >
      {(legs ?? [null, null, null]).map((leg, index) => (
        <span
          key={index}
          className="leg flex min-w-9 items-center justify-center rounded-[3px] bg-edge text-sm font-bold tabular-nums"
          style={{ flex: `${leg?.minutes ?? (index === 1 ? 3 : 1)} 1 0`, ...(leg && legStyle(leg)) }}
        >
          {leg?.minutes}
        </span>
      ))}
    </div>
  );
}

function Trip({ journey }: { journey: Journey }) {
  return (
    <>
      <Strip legs={journey.legs} />
      <ol className="divide-y divide-edge">
        {journey.legs.map((leg, index) => (
          <li key={index} className="flex justify-between gap-4 py-2">
            <span className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="size-4 shrink-0 rounded-[3px]" style={legStyle(leg)} />
              <span className="min-w-0 break-words">
                {leg.label}
                {leg.line && <span className="text-muted"> · {shortLine(leg.line)}</span>}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{leg.minutes} min</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function DestinationForm({ initial, onDone }: { initial: string; onDone: () => void }) {
  const [text, setText] = useState(initial);
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return;
        saveDestination(text.trim());
        onDone();
      }}
    >
      <label className="min-w-0 flex-1">
        <span className="mb-1 block font-semibold">Where do you go every day?</span>
        <input
          className="field"
          value={text}
          maxLength={100}
          placeholder="Office or campus"
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <button type="submit" className="primary press">
        Save
      </button>
      {initial && (
        <button type="button" className="secondary press" onClick={onDone}>
          Cancel
        </button>
      )}
    </form>
  );
}

function summarise(status: Status<Journey>, located: boolean, destination: string | null) {
  if (!located) return "Add an area first";
  if (!destination) return "Add your office to see it";
  if (status.state === "done") return `${status.data.minutes} min door to door to ${destination}`;
  if (status.state === "error") return "Not available right now";
  if (status.state === "loading") return "Finding the route...";
  return "Add your office to see it";
}

type Props = { area: string | null; hints?: PlaceHints; onSummary?: (text: string) => void };

export function Commute({ area, hints = NO_HINTS, onSummary }: Props) {
  const { link, stations, pin } = hints;
  const destination = useSyncExternalStore(subscribe, readDestination, () => null);
  const [editing, setEditing] = useState(false);
  const { status, retry } = usePost<Journey>(
    "/api/commute",
    (area || link || pin) && destination && !editing ? JSON.stringify({ from: area ?? "", to: destination, link, stations, pin }) : null,
  );
  const summary = summarise(status, Boolean(area || link || pin), destination);

  useEffect(() => {
    onSummary?.(summary);
  }, [onSummary, summary]);

  if (!destination || editing) return <DestinationForm initial={destination ?? ""} onDone={() => setEditing(false)} />;
  return (
    <div aria-live="polite">
      <p className="mb-3 flex items-center gap-2 font-semibold">
        <Pin />
        <span className="min-w-0 break-words">{destination}</span>
        <button type="button" className="link text-sm font-normal" onClick={() => setEditing(true)}>
          Change
        </button>
      </p>
      {status.state === "none" && <p>Add an area to see the commute.</p>}
      {status.state === "loading" && (
        <>
          <span className="sr-only">Finding the route</span>
          <Strip legs={null} />
        </>
      )}
      {status.state === "error" && (
        <>
          <p>{status.message}</p>
          {status.retry && (
            <button type="button" className="secondary press mt-3" onClick={retry}>
              Try again
            </button>
          )}
        </>
      )}
      {status.state === "done" && (
        <>
          <Trip journey={status.data} />
          <p className="mt-3 text-sm text-muted">
            Train times are estimates · © openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors
          </p>
        </>
      )}
    </div>
  );
}
