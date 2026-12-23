import type { Point, Station } from "./stations";

const GEOCODE = "https://api.heigit.org/pelias/v1/search";
const MATRIX = "https://api.heigit.org/openrouteservice/v2/matrix/foot-walking";
const BOX = { minLat: 2.6, maxLat: 3.5, minLon: 101.2, maxLon: 102.0 };
// A building or street; anything wider is the middle of an area.
const EXACT = new Set(["venue", "address", "street"]);

export const inBox = ({ lat, lon }: Point) =>
  lat >= BOX.minLat && lat <= BOX.maxLat && lon >= BOX.minLon && lon <= BOX.maxLon;

async function getJson(url: string, key: string, body?: unknown) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { Authorization: key, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`openrouteservice returned ${response.status} for ${new URL(url).pathname}`);
  return response.json();
}

const STREET = /\b(?:jalan|jln|lorong|lrg|lebuh|persiaran|lebuhraya)\b/i;
const GENERIC = new Set(["jalan", "jln", "taman", "tmn", "lorong", "lrg", "persiaran", "bandar", "kampung", "kg"]);
const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

// The map search often returns a confident wrong place, such as Jalan Ipoh in KL for "Ipoh".
export function fits(area: string, label: string) {
  const place = area.split(",")[0];
  const name = label.split(",")[0];
  if (STREET.test(name) && !STREET.test(place)) return false;
  const found = words(label).join(" ");
  return words(place).every((word) => GENERIC.has(word) || found.includes(word));
}

export type Located = Point & { label: string; precise: boolean };

export async function geocode(area: string, key: string): Promise<Located | null> {
  const query = new URLSearchParams({
    text: area,
    size: "5",
    "boundary.country": "MY",
    "boundary.rect.min_lat": String(BOX.minLat),
    "boundary.rect.max_lat": String(BOX.maxLat),
    "boundary.rect.min_lon": String(BOX.minLon),
    "boundary.rect.max_lon": String(BOX.maxLon),
  });
  const data = await getJson(`${GEOCODE}?${query}`, key);
  if (!Array.isArray(data?.features)) throw new Error("Unexpected geocode response");

  for (const feature of data.features) {
    const [lon, lat] = feature?.geometry?.coordinates ?? [];
    const label = feature?.properties?.label;
    if (typeof lat !== "number" || typeof lon !== "number" || typeof label !== "string") continue;
    if (!inBox({ lat, lon }) || !fits(area, label)) continue;
    return { lat, lon, label, precise: EXACT.has(feature.properties?.layer) };
  }
  // "SS15, Subang Jaya" falls back to "Subang Jaya".
  const wider = area.split(",").slice(1).join(",").trim();
  const found = wider ? await geocode(wider, key) : null;
  return found && { ...found, precise: false };
}

type StationWalk = { station: string; line: string; seconds: number; metres: number };

const toWalk = ({ seconds, ...walk }: StationWalk) => ({
  ...walk,
  metres: Math.round(walk.metres),
  minutes: Math.max(1, Math.round(seconds / 60)),
});

export const walkTimes = async (point: Point, stations: Station[], key: string) =>
  quickest(await walkEach(point, stations, key));

export async function walkEach(point: Point, stations: Station[], key: string) {
  const data = await getJson(MATRIX, key, {
    locations: [point, ...stations].map(({ lon, lat }) => [lon, lat]),
    sources: [0],
    destinations: stations.map((_, index) => index + 1),
    metrics: ["duration", "distance"],
  });
  const durations: unknown = data?.durations?.[0];
  const distances: unknown = data?.distances?.[0];
  if (!Array.isArray(durations) || !Array.isArray(distances)) throw new Error("Unexpected matrix response");

  return stations.flatMap(({ name, line }, index): StationWalk[] => {
    const seconds = durations[index];
    const metres = distances[index];
    if (typeof seconds !== "number" || typeof metres !== "number") return [];
    return [{ station: name, line, seconds, metres }];
  });
}

export function minutesTo(walks: StationWalk[], name: string) {
  const walk = walks.find((item) => item.station === name);
  return walk ? toWalk(walk) : null;
}

export function quickest(walks: StationWalk[]) {
  return walks.length ? toWalk(walks.reduce((best, item) => (item.seconds < best.seconds ? item : best))) : null;
}
