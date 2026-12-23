import { fail } from "@/lib/http";
import { limit } from "@/lib/limit";
import { locate, matchStation, readPlace } from "@/lib/locate";
import { minutesTo, quickest, walkEach } from "@/lib/ors";
import { distanceKm, nearestStations, type Station } from "@/lib/stations";

const MAX_WALK = 45;

export async function POST(request: Request) {
  const busy = limit(request, "walk", 30);
  if (busy) return busy;
  const body = await request.json().catch(() => null);
  const area = typeof body?.area === "string" ? body.area.trim() : "";
  const where = readPlace(body, area);
  if ((!area && !where.link && !where.pin) || area.length > 100)
    return fail(400, "no_area", "Add an area to see the walk.");

  const key = process.env.ORS_API_KEY;
  const unavailable = () => fail(503, "unavailable", "Walking time is unavailable.");
  if (!key) return fail(503, "no_key", "Walking time is not set up here.");

  try {
    const point = await locate(where, key);
    // Where the walk starts, so the map opens there.
    const start = point && { lat: point.lat, lon: point.lon };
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
        start,
      });
    }
    const named = point?.precise ? matchStation(where.stations) : null;
    const near = point ? nearestStations(point) : [];
    const stations = named && !near.some((station) => station.name === named.name) ? [...near, named] : near;
    const walks = point && stations.length ? await walkEach(point, stations, key) : [];
    const walk = quickest(walks.filter((item) => near.some((station) => station.name === item.station)));
    // A station close by with no short path usually means a highway in the map data, not a real 2 hour walk.
    const closest = near[0];
    if (point && closest && distanceKm(point, closest) <= 2 && (!walk || walk.minutes > MAX_WALK)) {
      const km = (station: Station) => `${distanceKm(point, station).toFixed(1)} km`;
      const also = named && named.name !== closest.name ? ` The ad names ${named.name}, ${km(named)} away.` : "";
      return fail(
        404,
        "no_path",
        `The map has no short walking path. ${closest.name} is ${km(closest)} away in a straight line.${also}`,
        { start },
      );
    }
    if (!point || !walk || walk.minutes > MAX_WALK)
      return fail(404, "no_station", "No station within a 45 min walk.", { start });
    const toNamed = named && named.name !== walk.station ? minutesTo(walks, named.name) : null;
    return Response.json({
      ...walk,
      from: point.label,
      precise: point.precise,
      start,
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
