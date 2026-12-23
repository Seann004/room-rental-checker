import rows from "@/data/stations.json";
import { geocode, type Located } from "./ors";
import { inBox, isPin } from "./place";
import { distanceKm, RENAMED, type Point, type Station } from "./stations";

const PINS = [
  /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
  /@(-?\d+\.\d+),(-?\d+\.\d+)/,
  /[?&](?:q|ll|query|destination|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
  /\bll\.(-?\d+\.\d+),(-?\d+\.\d+)/,
];
const SHORT = /^https:\/\/(?:maps\.app\.goo\.gl|goo\.gl)\//i;
const GOOGLE = /^https:\/\/(?:[a-z]+\.)*(?:google\.[a-z.]+|goo\.gl)\//i;

// The place pin (!3d!4d) comes before the map centre (@).
export function pointFromLink(url: string): Point | null {
  let text = url;
  try {
    text = decodeURIComponent(url);
  } catch {}
  for (const pin of PINS) {
    const match = text.match(pin);
    const point = match && { lat: Number(match[1]), lon: Number(match[2]) };
    if (point && inBox(point)) return point;
  }
  return null;
}

// Short links only hold the place after a redirect.
async function readLink(url: string): Promise<Point | null> {
  let current = url;
  for (let hop = 0; hop < 3; hop++) {
    const point = pointFromLink(current);
    if (point || !(hop ? GOOGLE : SHORT).test(current)) return point;
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(5_000),
    });
    const next = response.headers.get("location");
    if (!next) return null;
    current = new URL(next, current).href;
  }
  return pointFromLink(current);
}

export function matchStation(hints: string[]): Station | null {
  let best: Station | null = null;
  for (const hint of hints.map((text) => text.toLowerCase())) {
    for (const row of rows as Station[]) {
      const name = row.name.toLowerCase();
      if (hint.startsWith(name) && (!best || name.length > best.name.length)) best = row;
    }
  }
  return best && { ...best, name: RENAMED[best.name] ?? best.name };
}

export type Place = Located & { station?: Station };

// An exact place wins. Otherwise a station the ad names beats the middle of the area.
export type Where = { area: string; link: string; stations: string[]; pin: Point | null };

export async function locate({ area, link, stations, pin }: Where, key: string): Promise<Place | null> {
  if (pin) return { ...pin, label: "your pin", precise: true };
  if (link) {
    const point = await readLink(link).catch(() => null);
    if (point) return { ...point, label: "the map link in the ad", precise: true };
  }
  const found = area ? await geocode(area, key) : null;
  if (found?.precise) return found;
  const named = matchStation(stations);
  if (named && (!found || distanceKm(found, named) <= 5))
    return { lat: named.lat, lon: named.lon, label: `${named.name} station`, precise: false, station: named };
  return found;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function readPlace(body: unknown, area = ""): Where {
  const data = (body ?? {}) as Record<string, unknown>;
  const stations = Array.isArray(data.stations) ? data.stations.map((item) => text(item, 60)).filter(Boolean) : [];
  const pin = isPin(data.pin) ? { lat: data.pin.lat, lon: data.pin.lon } : null;
  return { area, link: text(data.link, 500), stations: stations.slice(0, 3), pin };
}
