import { fail } from "@/lib/http";
import { limit } from "@/lib/limit";
import { locate, matchStation, readPlace } from "@/lib/locate";
import { minutesTo, quickest, walkEach } from "@/lib/ors";
import { distanceKm, nearestStations } from "@/lib/stations";

const MAX_WALK = 45;

export async function POST(request: Request) {
  const busy = limit(request, "walk", 30);
  if (busy) return busy;
  const body = await request.json().catch(() => null);
  const area = typeof body?.area === "string" ? body.area.trim() : "";
  const { link, stations: hints } = readPlace(body);
  if ((!area && !link) || area.length > 100) return fail(400, "no_area", "Add an area to see the walk.");

  const key = process.env.ORS_API_KEY;
  const unavailable = () => fail(503, "unavailable", "Walking time is unavailable.");
  if (!key) return fail(503, "no_key", "Walking time is not set up here.");

  try {
    const point = await locate(area, link, key, hints);
    if (point?.station) {
      const { name, line } = point.station;
      return Response.json({
        station: name,
        line,
        minutes: 0,
        metres: 0,
        from: point.label,
        precise: false,
        unchecked: true,
      });
    }
    const named = point?.precise ? matchStation(hints) : null;
    const near = point ? nearestStations(point) : [];
    const stations = named && !near.some((station) => station.name === named.name) ? [...near, named] : near;
    const walks = point && stations.length ? await walkEach(point, stations, key) : [];
    const walk = quickest(walks.filter((item) => near.some((station) => station.name === item.station)));
    // A station close by with no short path usually means a highway in the map data, not a real 2 hour walk.
    const closest = near[0];
    if (point && closest && distanceKm(point, closest) <= 2 && (!walk || walk.minutes > MAX_WALK)) {
      const km = distanceKm(point, closest).toFixed(1);
      return fail(
        404,
        "no_path",
        `The map has no short walking path. ${closest.name} is ${km} km away in a straight line.`,
      );
    }
    if (!point || !walk || walk.minutes > MAX_WALK) return fail(404, "no_station", "No station within a 45 min walk.");
    const toNamed = named && named.name !== walk.station ? minutesTo(walks, named.name) : null;
    return Response.json({
      ...walk,
      from: point.label,
      precise: point.precise,
      ...(toNamed && {
        named: {
          station: toNamed.station,
          line: toNamed.line,
          minutes: toNamed.minutes,
        },
      }),
    });
  } catch (error) {
    console.warn("Walk failed:", error instanceof Error ? error.message : error);
    return unavailable();
  }
}
