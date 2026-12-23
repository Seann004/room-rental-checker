import { fail } from "./http";

const WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; start: number }>();

function clientId(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}

// Returns a 429 response when the caller is over the limit, otherwise null.
export function limit(request: Request, name: string, perMinute: number): Response | null {
  const now = Date.now();
  const key = `${name}:${clientId(request)}`;
  const entry = hits.get(key);
  if (!entry || now - entry.start >= WINDOW_MS) {
    if (hits.size > 10_000) hits.clear();
    hits.set(key, { count: 1, start: now });
    return null;
  }
  entry.count++;
  if (entry.count <= perMinute) return null;
  const response = fail(429, "busy", "Too many checks. Wait a minute and try again.");
  response.headers.set("Retry-After", String(Math.ceil((entry.start + WINDOW_MS - now) / 1000)));
  return response;
}

export function resetLimits() {
  hits.clear();
}
