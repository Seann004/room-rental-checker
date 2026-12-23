import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limit, resetLimits } from "@/lib/limit";

const from = (ip?: string) =>
  new Request("http://localhost/api/test", { headers: ip ? { "x-forwarded-for": ip } : {} });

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
    expect(hit(1, "extract", "2.2.2.2, 10.0.0.1")).toBeNull();
    expect(hit(1, "extract", "1.1.1.1")?.status).toBe(429);
  });

  it("resets after a minute", () => {
    hit(4);
    vi.setSystemTime(new Date("2026-01-01T00:01:00Z"));
    expect(hit(3)).toBeNull();
  });
});
