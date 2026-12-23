import { fail } from "@/lib/http";
import { limit } from "@/lib/limit";
import { geocode, walkTimes } from "@/lib/ors";
import { nearestStations } from "@/lib/stations";

const MAX_WALK = 45;

export async function POST(request: Request) {
  const busy = limit(request, "walk", 30);
  if (busy) return busy;
  const body = await request.json().catch(() => null);
  const area = typeof body?.area === "string" ? body.area.trim() : "";
  if (!area || area.length > 100) return fail(400, "no_area", "Add an area to see the walk.");

  const key = process.env.ORS_API_KEY;
  const unavailable = () => fail(503, "unavailable", "Walking time is unavailable.");
  if (!key) return fail(503, "no_key", "Walking time is not set up here.");

  try {
    const point = await geocode(area, key);
    const stations = point ? nearestStations(point) : [];
    const walk = point && stations.length ? await walkTimes(point, stations, key) : null;
    if (!point || !walk || walk.minutes > MAX_WALK) return fail(404, "no_station", "No station within a 45 min walk.");
    return Response.json({ ...walk, from: point.label });
  } catch (error) {
    console.warn("Walk failed:", error instanceof Error ? error.message : error);
    return unavailable();
  }
}
