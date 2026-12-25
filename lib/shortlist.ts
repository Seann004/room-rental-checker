import { cleanTicks } from "./payChecks";
import { isPin } from "./place";
import type { Point } from "./stations";
import type { Details, Part, Quote, Walk } from "./types";
import { checkQuotes } from "./warnings";

export const MAX_ROOMS = 5;
export const ROOMS_KEY = "room-checker:rooms:v1";

export type Saved = { key: string; adText: string; quotes: Quote[]; details: Details; walk: Walk | null; pin: Point | null; ticks: string[] };

const ROOM_TYPES = ["single", "medium", "master", "studio", "unknown"];
const UTILITIES = ["yes", "no", "unknown"];

type Data = Record<string, unknown>;

const isData = (value: unknown): value is Data => typeof value === "object" && value !== null;
const isNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const orNull = (value: unknown, check: (value: unknown) => boolean) => value === null || check(value);

const isPart = (value: unknown): value is Part =>
  value === null || (isData(value) && isNumber(value.value) && (value.unit === "months" || value.unit === "rm"));

function isDetails(value: unknown): value is Details {
  if (!isData(value)) return false;
  return (
    orNull(value.rent, isNumber) &&
    orNull(value.area, (area) => typeof area === "string") &&
    ROOM_TYPES.includes(value.roomType as string) &&
    UTILITIES.includes(value.utilities as string) &&
    isPart(value.security) &&
    isPart(value.advance) &&
    isPart(value.utilityDeposit) &&
    isPart(value.otherDeposit ?? null) &&
    orNull(value.tenancyMonths, isNumber) &&
    orNull(value.claimedWalkMin, isNumber)
  );
}

const isWalk = (value: unknown): value is Walk =>
  isData(value) &&
  ["station", "line", "from"].every((name) => typeof value[name] === "string") &&
  isNumber(value.minutes) &&
  isNumber(value.metres);

// Anything unreadable is dropped, so a bad save never breaks the page.
export function loadRooms(raw: string | null): Saved[] {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const rooms: Saved[] = [];
  for (const room of data) {
    if (rooms.length === MAX_ROOMS) break;
    if (!isData(room) || typeof room.key !== "string" || !room.key || typeof room.adText !== "string") continue;
    if (!isDetails(room.details) || rooms.some((saved) => saved.key === room.key)) continue;
    const walk = isWalk(room.walk) ? room.walk : null;
    const pin = isPin(room.pin) ? { lat: room.pin.lat, lon: room.pin.lon } : null;
    const quotes = checkQuotes(room.quotes, room.adText);
    rooms.push({ key: room.key, adText: room.adText, quotes, details: room.details, walk, pin, ticks: cleanTicks(room.ticks) });
  }
  return rooms;
}

export const saveRooms = (rooms: Saved[]) => JSON.stringify(rooms.slice(0, MAX_ROOMS));

export const newKey = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

// Android share target: title and text often repeat, and the url is only useful alone.
export function readShare(params: URLSearchParams) {
  const [title, text, url] = ["title", "text", "url"].map((name) => params.get(name)?.trim() ?? "");
  const body = text || url;
  return [body.includes(title) ? "" : title, body].filter(Boolean).join("\n").slice(0, 5000);
}
