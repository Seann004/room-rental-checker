import { useEffect, useRef, useState } from "react";
import { RADIUS, walkMinutes, type Category, type Nearby as Places } from "@/lib/nearby";
import { NO_HINTS, type PlaceHints } from "@/lib/place";
import { gsap, useReveal } from "./motion";

type Result<T> = { state: "done"; data: T } | { state: "error"; message: string; retry: boolean };
export type Status<T> = { state: "none" } | { state: "loading" } | Result<T>;

const answers = new Map<string, Result<unknown>>();

// Posts once per payload and keeps every answer except ones worth retrying.
export function usePost<T>(url: string, payload: string | null) {
  const key = payload && `${url} ${payload.toLowerCase()}`;
  const [latest, setLatest] = useState<{ key: string; result: Result<T> } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key || !payload || answers.has(key)) return;
    let live = true;
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload })
      .then(async (response): Promise<Result<T>> => {
        const body = await response.json();
        if (response.ok) return { state: "done", data: body };
        const retry = response.status === 429 || (response.status >= 500 && body.error?.code !== "no_key");
        return { state: "error", message: body.error?.message ?? "Something went wrong.", retry };
      })
      .catch((): Result<T> => ({ state: "error", message: "Could not connect. Try again.", retry: true }))
      .then((result) => {
        if (!(result.state === "error" && result.retry)) answers.set(key, result);
        if (live) setLatest({ key, result });
      });
    return () => {
      live = false;
    };
  }, [url, key, payload, attempt]);

  const known = key ? ((answers.get(key) as Result<T>) ?? (latest?.key === key ? latest.result : null)) : null;
  const status: Status<T> = !key ? { state: "none" } : (known ?? { state: "loading" });
  const retry = () => {
    setLatest(null);
    setAttempt((count) => count + 1);
  };
  return { status, retry };
}

function Food() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10">
      <path d="M22 4L31 17M27 3L34 15" stroke="#463b32" strokeWidth="2" strokeLinecap="round" />
      <path d="M5 19H35Q35 32 20 32Q5 32 5 19Z" fill="#c9a67d" />
      <path d="M8 19Q20 12 32 19Z" fill="#f1e8da" />
      <path d="M5 19H35V21.5H5Z" fill="#a98567" />
      <path d="M13 32H27V35H13Z" fill="#8d6b50" />
    </svg>
  );
}

function Shop() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10">
      <path d="M6 16H34V35H6Z" fill="#e6dccd" />
      <path d="M4 7H36L34 16H6Z" fill="#a3352a" />
      <path d="M12 7H16L15 16H11ZM24 7H28L29 16H25Z" fill="#fcfaf7" />
      <path d="M10 21H18V35H10Z" fill="#8d6b50" />
      <path d="M22 21H30V29H22Z" fill="#2f5563" />
    </svg>
  );
}

function Laundry() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10">
      <rect x="7" y="4" width="26" height="32" rx="3" fill="#f1e8da" />
      <path d="M7 11H33" stroke="#cbbca5" strokeWidth="2" />
      <circle cx="12" cy="7.5" r="1.5" fill="#a98567" />
      <circle cx="20" cy="23" r="9" fill="#857868" />
      <circle cx="20" cy="23" r="6.5" fill="#2f5563" />
      <path d="M13.6 24Q17 21.5 20 24T26.4 24A6.5 6.5 0 0 1 13.6 24Z" fill="#6f8f99" />
    </svg>
  );
}

function Clinic() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10">
      <rect x="5" y="5" width="30" height="30" rx="4" fill="#fcfaf7" stroke="#c6b9a7" strokeWidth="2" />
      <path d="M16 10H24V16H30V24H24V30H16V24H10V16H16Z" fill="#a3352a" />
    </svg>
  );
}

const TILES: [Category, string, () => React.ReactNode][] = [
  ["food", "Food", Food],
  ["shop", "Shop", Shop],
  ["laundry", "Laundry", Laundry],
  ["clinic", "Clinic", Clinic],
];

function Tiles({ places }: { places: Places | null }) {
  const list = useRef<HTMLUListElement>(null);
  useReveal(list, () => {
    gsap.from(".tile", { y: 14, opacity: 0, duration: 0.3, stagger: 0.07, ease: "power2.out" });
  });
  return (
    <ul
      ref={list}
      className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${places ? "" : "animate-pulse motion-reduce:animate-none"}`}
    >
      {TILES.map(([category, name, Icon]) => {
        const place = places?.[category];
        return (
          <li
            key={category}
            className="tile flex flex-col gap-1 rounded-md border border-edge bg-sand p-3 shadow-[0_3px_0_var(--color-edge)]"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold">{name}</span>
              <Icon />
            </span>
            {place?.count ? (
              <span className="sign text-2xl leading-7 tabular-nums">{place.count}</span>
            ) : (
              <span className="sign text-2xl leading-7 text-edge">
                <span aria-hidden="true">&ndash;</span>
                <span className="sr-only">{places ? "None" : "Loading"}</span>
              </span>
            )}
            <span className="text-sm text-muted">
              {place?.metres != null ? `${walkMinutes(place.metres)} min walk` : "\u00a0"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const NOUNS: [Category, string, string][] = [
  ["food", "food", "food"],
  ["shop", "shop", "shops"],
  ["laundry", "laundry", "laundries"],
  ["clinic", "clinic", "clinics"],
];

function summarise(status: Status<{ places: Places }>) {
  if (status.state === "none") return "Add an area first";
  if (status.state === "loading") return "Finding places...";
  if (status.state === "error") return "Not available right now";
  const counts = NOUNS.filter(([category]) => status.data.places[category].count).map(([category, one, many]) => {
    const count = status.data.places[category].count;
    return `${count} ${count === 1 ? one : many}`;
  });
  return counts.length ? `${counts.join(", ")} in ${RADIUS} m` : `Nothing found within ${RADIUS} m`;
}

type Props = { area: string | null; hints?: PlaceHints; onSummary?: (text: string) => void };

export function Nearby({ area, hints = NO_HINTS, onSummary }: Props) {
  const { link, stations, pin } = hints;
  const { status, retry } = usePost<{ places: Places; from: string }>(
    "/api/nearby",
    area || link || pin ? JSON.stringify({ area: area ?? "", link, stations, pin }) : null,
  );
  const summary = summarise(status);

  useEffect(() => {
    onSummary?.(summary);
  }, [onSummary, summary]);

  return (
    <div aria-live="polite">
      {status.state === "none" && <p>Add an area to see what is nearby.</p>}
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
      {(status.state === "loading" || status.state === "done") && (
        <>
          <Tiles key={status.state} places={status.state === "done" ? status.data.places : null} />
          <p className="mt-3 text-sm text-muted">
            Within {RADIUS} m{status.state === "done" && ` of ${status.data.from}`} · © OpenStreetMap contributors
          </p>
        </>
      )}
    </div>
  );
}
