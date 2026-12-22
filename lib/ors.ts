import type { Point, Station } from "./stations";
import type { Walk } from "./types";

const GEOCODE = "https://api.heigit.org/pelias/v1/search";
const MATRIX = "https://api.heigit.org/openrouteservice/v2/matrix/foot-walking";
const BOX = { minLat: 2.6, maxLat: 3.5, minLon: 101.2, maxLon: 102.0 };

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

export async function geocode(area: string, key: string): Promise<(Point & { label: string }) | null> {
  const query = new URLSearchParams({
    text: area,
    size: "1",
    "boundary.country": "MY",
    "boundary.rect.min_lat": String(BOX.minLat),
    "boundary.rect.max_lat": String(BOX.maxLat),
    "boundary.rect.min_lon": String(BOX.minLon),
    "boundary.rect.max_lon": String(BOX.maxLon),
  });
  const data = await getJson(`${GEOCODE}?${query}`, key);
  if (!Array.isArray(data?.features)) throw new Error("Unexpected geocode response");
  if (!data.features.length) return null;

  const [lon, lat] = data.features[0]?.geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lon !== "number") throw new Error("Unexpected geocode response");
  if (lat < BOX.minLat || lat > BOX.maxLat || lon < BOX.minLon || lon > BOX.maxLon) return null;

  const label = data.features[0].properties?.label;
  return { lat, lon, label: typeof label === "string" ? label : area };
}

export async function walkTimes(
  point: Point,
  stations: Station[],
  key: string,
): Promise<Omit<Walk, "from"> | null> {
  const data = await getJson(MATRIX, key, {
    locations: [point, ...stations].map(({ lon, lat }) => [lon, lat]),
    sources: [0],
    destinations: stations.map((_, index) => index + 1),
    metrics: ["duration", "distance"],
  });
  const durations: unknown = data?.durations?.[0];
  const distances: unknown = data?.distances?.[0];
  if (!Array.isArray(durations) || !Array.isArray(distances)) throw new Error("Unexpected matrix response");

  const walks = stations.flatMap(({ name, line }, index) => {
    const seconds = durations[index];
    const metres = distances[index];
    if (typeof seconds !== "number" || typeof metres !== "number") return [];
    return [{ station: name, line, seconds, metres }];
  });
  if (!walks.length) return null;

  const { seconds, ...walk } = walks.reduce((best, item) => (item.seconds < best.seconds ? item : best));
  return { ...walk, metres: Math.round(walk.metres), minutes: Math.max(1, Math.round(seconds / 60)) };
}
