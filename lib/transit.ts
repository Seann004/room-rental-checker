import rows from "@/data/stations.json";
import { RENAMED, type Station } from "./stations";
import type { Walk } from "./types";

export type Leg = { kind: "walk" | "train"; minutes: number; label: string; line?: string };
export type Journey = { minutes: number; legs: Leg[] };

const HOP = 2.5;
const TRANSFER = 5;
const WAIT = 4;

const stations = rows as Station[];
const shown = (name: string) => RENAMED[name] ?? name;

function neighbours(index: number): [number, number][] {
  const here = stations[index];
  const next: [number, number][] = [];
  for (const step of [-1, 1]) {
    const other = stations[index + step];
    if (other?.line === here.line) next.push([index + step, HOP]);
  }
  stations.forEach((other, at) => {
    if (at !== index && other.name === here.name) next.push([at, TRANSFER]);
  });
  return next;
}

function indexOf(station: Station) {
  return stations.findIndex((row) => row.line === station.line && row.lat === station.lat && row.lon === station.lon);
}

// Dijkstra over (station, line) pairs. Null when both are the same station.
export function trainTrip(from: Station, to: Station): Leg[] | null {
  const start = indexOf(from);
  const end = indexOf(to);
  if (start < 0 || end < 0) throw new Error("Unknown station");
  const target = stations[end].name;
  if (stations[start].name === target) return null;

  const cost = stations.map(() => Infinity);
  const previous: number[] = stations.map(() => -1);
  const done = new Set<number>();
  stations.forEach((row, index) => {
    if (row.name === stations[start].name) cost[index] = 0;
  });

  let last = -1;
  while (last < 0) {
    let at = -1;
    cost.forEach((value, index) => {
      if (!done.has(index) && value < Infinity && (at < 0 || value < cost[at])) at = index;
    });
    if (at < 0) return null;
    done.add(at);
    if (stations[at].name === target) last = at;
    for (const [next, minutes] of neighbours(at)) {
      if (cost[at] + minutes < cost[next]) {
        cost[next] = cost[at] + minutes;
        previous[next] = at;
      }
    }
  }

  const path = [last];
  while (previous[path[0]] >= 0) path.unshift(previous[path[0]]);

  const legs: Leg[] = [];
  let board = path[0];
  path.forEach((at, step) => {
    const next = path[step + 1];
    if (next !== undefined && stations[next].line === stations[at].line) return;
    const minutes = (step - path.indexOf(board)) * HOP + (legs.length ? TRANSFER : WAIT);
    legs.push({
      kind: "train",
      minutes: Math.round(minutes),
      label: `${shown(stations[board].name)} to ${shown(stations[at].name)}`,
      line: stations[at].line,
    });
    board = next;
  });
  return legs;
}

type Reach = Pick<Walk, "station" | "minutes"> | null;

export function plan(first: Reach, ride: Leg[] | null, last: Reach, direct: number | null, place: string) {
  const walk = (minutes: number, label: string): Leg => ({ kind: "walk", minutes, label });
  const legs =
    first && ride && last
      ? [walk(first.minutes, `Walk to ${first.station}`), ...ride, walk(last.minutes, `Walk to ${place}`)]
      : null;
  const total = legs?.reduce((sum, leg) => sum + leg.minutes, 0) ?? Infinity;
  if (direct !== null && direct <= total) return { minutes: direct, legs: [walk(direct, `Walk to ${place}`)] };
  return legs && { minutes: total, legs };
}
