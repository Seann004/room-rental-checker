import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limit, resetLimits, takeGemini } from "@/lib/limit";

const from = (ip?: string) =>
  new Request("http://localhost/api/test", { headers: ip ? { "x-vercel-forwarded-for": ip } : {} });

function hit(times: number, name = "test", ip?: string) {
  let response: Response | null = null;
  for (let i = 0; i < times; i++) response = limit(from(ip), name, 3);
  return response;
}

beforeEach(() => {
  resetLimits();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("limit", () => {
  it("lets calls under the limit through", () => {
    expect(hit(3)).toBeNull();
  });

  it("returns 429 with a retry time once over the limit", async () => {
    hit(3);
    vi.advanceTimersByTime(20_000);
    const response = hit(1)!;
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("40");
    expect((await response.json()).error.code).toBe("busy");
  });

  it("counts names and callers separately", () => {
    hit(3, "extract", "1.1.1.1");
    expect(hit(1, "walk", "1.1.1.1")).toBeNull();
    expect(hit(1, "extract", "2.2.2.2")).toBeNull();
    expect(hit(1, "extract", "1.1.1.1")?.status).toBe(429);
  });

  it("ignores headers a caller can forge", () => {
    const forged = (ip: string) =>
      new Request("http://localhost/api/test", { headers: { "x-forwarded-for": ip, "x-real-ip": ip } });
    for (let i = 0; i < 3; i++) expect(limit(forged(`1.1.1.${i}`), "test", 3)).toBeNull();
    expect(limit(forged("9.9.9.9"), "test", 3)?.status).toBe(429);
    expect(hit(1, "test", "1.1.1.1")).toBeNull();
  });

  it("counts an IPv6 /64 as one caller", () => {
    hit(1, "test", "2001:db8:0:1::1");
    hit(1, "test", "2001:0db8:0000:0001:aaaa:bbbb:cccc:dddd");
    hit(1, "test", "2001:DB8::1:0:0:0:5");
    expect(hit(1, "test", "2001:db8:0:1:ffff::")?.status).toBe(429);
    expect(hit(1, "test", "2001:db8:0:2::1")).toBeNull();
  });

  it("reads IPv4 inside IPv6 as IPv4", () => {
    hit(3, "test", "1.1.1.1");
    expect(hit(1, "test", "::ffff:1.1.1.1")?.status).toBe(429);
    expect(hit(1, "test", "::ffff:2.2.2.2")).toBeNull();
  });

  it("keeps a blocked caller blocked when many others arrive", () => {
    hit(1, "test", "first");
    hit(4, "test", "1.1.1.1");
    for (let i = 0; i < 9_999; i++) hit(1, "test", `caller-${i}`);
    expect(hit(1, "test", "1.1.1.1")?.status).toBe(429);
  });

  it("resets after a minute", () => {
    hit(4);
    vi.setSystemTime(new Date("2026-01-01T00:01:00Z"));
    expect(hit(3)).toBeNull();
  });
});

describe("takeGemini", () => {
  const take = (times: number) => Array.from({ length: times }, takeGemini).filter(Boolean).length;

  it("stops at the cap until midnight Pacific time", () => {
    vi.stubEnv("GEMINI_DAILY_LIMIT", "2");
    expect(take(3)).toBe(2);
    vi.setSystemTime(new Date("2026-01-01T07:59:00Z"));
    expect(takeGemini()).toBe(false);
    vi.setSystemTime(new Date("2026-01-01T08:00:00Z"));
    expect(takeGemini()).toBe(true);
  });

  it.each(["", "lots", "-5", "1.5", "Infinity"])("uses the default for %j", (value) => {
    vi.stubEnv("GEMINI_DAILY_LIMIT", value);
    expect(take(300)).toBe(200);
  });

  it("can be turned off with 0 and is cleared by resetLimits", () => {
    vi.stubEnv("GEMINI_DAILY_LIMIT", "0");
    expect(takeGemini()).toBe(false);
    vi.stubEnv("GEMINI_DAILY_LIMIT", "1");
    expect(take(2)).toBe(1);
    resetLimits();
    expect(takeGemini()).toBe(true);
  });
});
