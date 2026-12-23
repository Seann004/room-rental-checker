import rows from "@/data/stations.json";

export type Point = { lat: number; lon: number };
export type Station = Point & { name: string; line: string };

const MAX_KM = 5;
export const RENAMED: Record<string, string> = { PWTC: "WTC KL", Maharajalela: "Merdeka 118" };

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function nearestStations(point: Point, count = 3): Station[] {
  const seen = new Set<string>();
  return (rows as Station[])
    .map((row) => ({ row, km: distanceKm(point, row) }))
    .filter(({ km }) => km <= MAX_KM)
    .sort((a, b) => a.km - b.km)
    .filter(({ row }) => !seen.has(row.name) && seen.add(row.name))
    .slice(0, count)
    .map(({ row }) => ({ ...row, name: RENAMED[row.name] ?? row.name }));
}
