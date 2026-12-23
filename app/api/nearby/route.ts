import { fail } from "@/lib/http";
import { limit } from "@/lib/limit";
import { cached, overpassQuery, remember, summarise } from "@/lib/nearby";
import { locate, readPlace } from "@/lib/locate";

// The main server is often full, so it gets a short wait before the mirror.
const SERVERS = [
  { url: "https://overpass-api.de/api/interpreter", wait: 6_000 },
  { url: "https://maps.mail.ru/osm/tools/overpass/api/interpreter", wait: 15_000 },
];

async function askOverpass(query: string): Promise<unknown> {
  let problem: unknown;
  for (const server of [...SERVERS]) {
    try {
      const response = await fetch(server.url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "room-rental-checker" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(server.wait),
      });
      if (!response.ok) throw new Error(`Overpass returned ${response.status}`);
      return await response.json();
    } catch (error) {
      problem = error;
      // A server that fails moves to the back of the queue.
      SERVERS.push(...SERVERS.splice(SERVERS.indexOf(server), 1));
    }
  }
  throw problem;
}

export async function POST(request: Request) {
  const busy = limit(request, "nearby", 20);
  if (busy) return busy;
  const body = await request.json().catch(() => null);
  const area = typeof body?.area === "string" ? body.area.trim() : "";
  const { link, stations } = readPlace(body);
  if ((!area && !link) || area.length > 100) return fail(400, "no_area", "Add an area to see what is nearby.");

  const key = process.env.ORS_API_KEY;
  if (!key) return fail(503, "no_key", "Nearby places are not set up here.");

  try {
    const point = await locate(area, link, key, stations);
    if (!point) return fail(404, "not_found", `Could not find ${area || "the room"} on the map.`);

    const known = cached(point);
    if (known) return Response.json({ places: known, from: point.label });

    const places = summarise(await askOverpass(overpassQuery(point)), point);
    remember(point, places);
    return Response.json({ places, from: point.label });
  } catch (error) {
    console.warn("Nearby failed:", error instanceof Error ? error.message : error);
    return fail(503, "unavailable", "Nearby places are unavailable.");
  }
}
