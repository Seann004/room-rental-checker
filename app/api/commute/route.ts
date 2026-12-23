import { fail } from "@/lib/http";
import { limit } from "@/lib/limit";
import { locate, readPlace } from "@/lib/locate";
import { geocode, walkTimes } from "@/lib/ors";
import { nearestStations, type Point, type Station } from "@/lib/stations";
import { plan, trainTrip } from "@/lib/transit";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export async function POST(request: Request) {
  const busy = limit(request, "commute", 20);
  if (busy) return busy;
  const body = await request.json().catch(() => null);
  const from = text(body?.from);
  const to = text(body?.to);
  const { link, stations } = readPlace(body);
  if (!from && !link) return fail(400, "no_area", "Add an area to see the commute.");
  if (!to) return fail(400, "no_destination", "Add where you go every day.");
  if (from.length > 100 || to.length > 100) return fail(400, "too_long", "Use a shorter place name.");

  const key = process.env.ORS_API_KEY;
  if (!key) return fail(503, "no_key", "Commute time is not set up here.");

  try {
    const [start, end] = await Promise.all([locate(from, link, key, stations), geocode(to, key)]);
    if (!start) return fail(404, "not_found", `Could not find ${from || "the room"} on the map.`);
    if (!end) return fail(404, "not_found", `Could not find ${to} on the map.`);

    const near = [nearestStations(start), nearestStations(end)];
    const walkTo = (point: Point, stations: Station[]) => (stations.length ? walkTimes(point, stations, key) : null);
    const [first, last, direct] = await Promise.all([
      walkTo(start, near[0]),
      walkTo(end, near[1]),
      walkTimes(start, [{ ...end, name: to, line: "" }], key),
    ]);
    const [a, b] = [first, last].map((walk, index) =>
      near[index].find((row) => row.name === walk?.station && row.line === walk?.line),
    );
    const ride = a && b ? trainTrip(a, b) : null;

    const journey = plan(first, ride, last, direct?.minutes ?? null, to);
    if (!journey) return fail(404, "no_route", "No train route found between these places.");
    return Response.json({ ...journey, from: start.label, to: end.label });
  } catch (error) {
    console.warn("Commute failed:", error instanceof Error ? error.message : error);
    return fail(503, "unavailable", "Commute time is unavailable.");
  }
}
