import type { Point } from "./stations";

export const CATEGORIES = ["food", "shop", "laundry", "clinic"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Nearby = Record<Category, { count: number; metres: number | null }>;

export const RADIUS = 500;

const TAGS: Record<Category, [key: string, values: string[]]> = {
  food: ["amenity", ["restaurant", "fast_food", "cafe", "food_court"]],
  shop: ["shop", ["convenience", "supermarket"]],
  laundry: ["shop", ["laundry", "dry_cleaning"]],
  clinic: ["amenity", ["clinic", "doctors", "hospital", "pharmacy"]],
};

export function overpassQuery({ lat, lon }: Point) {
  const parts = CATEGORIES.map((category) => {
    const [key, values] = TAGS[category];
    return `nwr["${key}"~"^(${values.join("|")})$"](around:${RADIUS},${lat},${lon});`;
  });
  return `[out:json][timeout:15];(${parts.join("")});out center qt;`;
}

function metresBetween(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}

function categoryOf(tags: Record<string, unknown>): Category | null {
  return (
    CATEGORIES.find((category) => {
      const [key, values] = TAGS[category];
      return typeof tags[key] === "string" && values.includes(tags[key]);
    }) ?? null
  );
}

export function summarise(data: unknown, from: Point): Nearby {
  const { elements, remark } = (data ?? {}) as { elements?: unknown; remark?: unknown };
  if (!Array.isArray(elements)) throw new Error("Unexpected Overpass response");
  // A timed out query still returns 200, with partial elements and a remark.
  if (typeof remark === "string" && /error/i.test(remark)) throw new Error(remark);

  const result = Object.fromEntries(CATEGORIES.map((category) => [category, { count: 0, metres: null }])) as Nearby;
  for (const element of elements) {
    const category = categoryOf(element?.tags ?? {});
    const at = element?.center ?? element;
    if (!category || typeof at?.lat !== "number" || typeof at?.lon !== "number") continue;
    const metres = Math.round(metresBetween(from, at));
    if (metres > RADIUS) continue;
    const place = result[category];
    place.count++;
    place.metres = place.metres === null ? metres : Math.min(place.metres, metres);
  }
  return result;
}

const DAY = 86_400_000;
const cache = new Map<string, { at: number; places: Nearby }>();
const spot = ({ lat, lon }: Point) => `${lat.toFixed(3)},${lon.toFixed(3)}`;

export function cached(point: Point) {
  const hit = cache.get(spot(point));
  return hit && Date.now() - hit.at < DAY ? hit.places : null;
}

export function remember(point: Point, places: Nearby) {
  if (cache.size > 1000) cache.clear();
  cache.set(spot(point), { at: Date.now(), places });
}

export function resetCache() {
  cache.clear();
}

export const walkMinutes = (metres: number) => Math.max(1, Math.round(metres / 80));
