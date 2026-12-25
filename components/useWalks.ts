import { useRef } from "react";
import { findHints } from "@/lib/place";
import type { Point } from "@/lib/stations";
import type { Details, Walk } from "@/lib/types";

export type WalkStatus =
  | { state: "none" }
  | { state: "loading" }
  | { state: "done"; walk: Walk }
  | { state: "error"; message: string; retry: boolean; far?: boolean; pathless?: boolean };

type Start = { details: Details; adText: string; pin: Point | null };

const walkKey = ({ details: { area }, adText, pin }: Start) => {
  const { link, stations } = findHints(adText);
  return [area ?? "", link ?? "", pin ? `${pin.lat},${pin.lon}` : "", ...stations].join("\n").toLowerCase();
};

// Finds walks and remembers them, so going back to a room does not ask again.
export function useWalks(save: (id: number, walk: WalkStatus) => void) {
  const walks = useRef(new Map<string, WalkStatus>());

  function remember(start: Start, walk: Walk) {
    walks.current.set(walkKey(start), { state: "done", walk });
  }

  async function findWalk({ id, ...start }: Start & { id: number }) {
    const { details, adText, pin } = start;
    const { area } = details;
    const { link, stations } = findHints(adText);
    if (!area && !link && !pin) return save(id, { state: "none" });
    const key = walkKey(start);
    const known = walks.current.get(key);
    if (known) return save(id, known);
    save(id, { state: "loading" });
    try {
      const response = await fetch("/api/walk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area: area ?? "", link, stations, pin }),
      });
      const body = await response.json();
      const retry = response.status >= 500 && body.error?.code !== "no_key";
      const walk: WalkStatus = response.ok
        ? { state: "done", walk: body }
        : { state: "error", message: body.error.message, retry, far: body.error.code === "no_station", pathless: body.error.code === "no_path" };
      if (!retry) walks.current.set(key, walk);
      save(id, walk);
    } catch {
      save(id, { state: "error", message: "Walking time is unavailable.", retry: true });
    }
  }

  return { findWalk, remember };
}
