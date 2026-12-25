import { fail } from "./http";

const WINDOW_MS = 60_000;
const MAX_CALLERS = 10_000;
const DAILY_GEMINI = 200;
const hits = new Map<string, { count: number; start: number }>();
let gemini = { day: "", count: 0 };

// One IPv6 user can hold a whole /64, so only the first four groups count.
function network(ip: string): string {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;
  const [left, right] = ip.split("::").map((side) => side.split(":").filter(Boolean));
  const zeros = Array(Math.max(0, 8 - left.length - (right?.length ?? 0))).fill("0");
  const groups = [...left, ...zeros, ...(right ?? [])].slice(0, 4);
  return groups.map((group) => parseInt(group, 16).toString(16)).join(":");
}

// Vercel sets this header itself. x-forwarded-for can be forged elsewhere, so it is not used.
// Without Vercel, as in local running, everyone is one caller.
function clientId(request: Request): string {
  const ip = request.headers.get("x-vercel-forwarded-for")?.trim();
  return ip ? network(ip) : "local";
}

// Returns a 429 response when the caller is over the limit, otherwise null.
export function limit(request: Request, name: string, perMinute: number): Response | null {
  const now = Date.now();
  const key = `${name}:${clientId(request)}`;
  const entry = hits.get(key);
  if (!entry || now - entry.start >= WINDOW_MS) {
    hits.delete(key);
    // The oldest entry comes first.
    if (hits.size >= MAX_CALLERS) hits.delete(hits.keys().next().value!);
    hits.set(key, { count: 1, start: now });
    return null;
  }
  entry.count++;
  if (entry.count <= perMinute) return null;
  const response = fail(429, "busy", "Too many checks. Wait a minute and try again.");
  response.headers.set("Retry-After", String(Math.ceil((entry.start + WINDOW_MS - now) / 1000)));
  return response;
}

function dailyLimit(): number {
  const value = process.env.GEMINI_DAILY_LIMIT?.trim() ?? "";
  return /^\d+$/.test(value) ? Number(value) : DAILY_GEMINI;
}

// Counts one Gemini call. False means today's calls are used up on this server.
// The day changes at midnight Pacific time, like Google's own quota.
export function takeGemini(): boolean {
  const day = new Date().toLocaleDateString("en-US", { timeZone: "America/Los_Angeles" });
  if (gemini.day !== day) gemini = { day, count: 0 };
  if (gemini.count >= dailyLimit()) return false;
  gemini.count++;
  return true;
}

export function resetLimits() {
  hits.clear();
  gemini = { day: "", count: 0 };
}
