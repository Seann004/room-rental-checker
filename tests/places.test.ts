import { fits } from "@/lib/ors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as commute } from "@/app/api/commute/route";
import { POST as nearby } from "@/app/api/nearby/route";
import { resetLimits } from "@/lib/limit";
import { overpassQuery, resetCache, summarise, walkMinutes } from "@/lib/nearby";

const fetchMock = vi.fn();

beforeEach(() => {
  resetLimits();
  resetCache();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ORS_API_KEY", "test");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function read(response: Response) {
  const body = await response.json();
  return { status: response.status, code: body.error?.code, body };
}

const post = (route: (request: Request) => Promise<Response>, body: unknown) =>
  route(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) })).then(read);

// Names every query below so the place check accepts it.
const place = (lon: number, lat: number, label = "KLCC office, far away, Kuala Lumpur") =>
  Response.json({ features: [{ geometry: { coordinates: [lon, lat] }, properties: { label } }] });
const matrix = (...seconds: number[]) =>
  Response.json({ durations: [seconds], distances: [seconds.map((value) => value * 1.3)] });

const KLCC = [101.713287, 3.158935] as const;
const PASAR_SENI = [101.69531, 3.142439] as const;

describe("POST /api/commute", () => {
  const send = (from: unknown, to: unknown) => post(commute, { from, to });

  it("rejects bad input and a missing key", async () => {
    expect(await send("", "KLCC")).toMatchObject({ status: 400, code: "no_area" });
    expect(await send("KLCC", " ")).toMatchObject({ status: 400, code: "no_destination" });
    expect(await send("KLCC", "a".repeat(101))).toMatchObject({ status: 400, code: "too_long" });
    vi.stubEnv("ORS_API_KEY", "");
    expect(await send("KLCC", "Pasar Seni")).toMatchObject({ status: 503, code: "no_key" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("walks to the train, rides and walks to the door", async () => {
    fetchMock
      .mockResolvedValueOnce(place(...KLCC, "KLCC"))
      .mockResolvedValueOnce(place(...PASAR_SENI, "Office"))
      .mockResolvedValueOnce(matrix(300, 600, 900))
      .mockResolvedValueOnce(matrix(360, 600, 900))
      .mockResolvedValueOnce(matrix(3000));
    const { status, body } = await send("KLCC", "Office");
    expect(status).toBe(200);
    expect(body).toEqual({
      minutes: 25,
      from: "KLCC",
      to: "Office",
      legs: [
        { kind: "walk", minutes: 5, label: "Walk to KLCC" },
        { kind: "train", minutes: 14, label: "KLCC to Pasar Seni", line: "LRT Kelana Jaya Line" },
        { kind: "walk", minutes: 6, label: "Walk to Office" },
      ],
    });
  });

  it("walks when the place is close", async () => {
    fetchMock
      .mockResolvedValueOnce(place(...KLCC))
      .mockResolvedValueOnce(place(...PASAR_SENI))
      .mockResolvedValueOnce(matrix(300, 600, 900))
      .mockResolvedValueOnce(matrix(360, 600, 900))
      .mockResolvedValueOnce(matrix(1200));
    expect((await send("KLCC", "Office")).body).toMatchObject({
      minutes: 20,
      legs: [{ kind: "walk", minutes: 20, label: "Walk to Office" }],
    });
  });

  it("reports places it cannot find or reach", async () => {
    fetchMock.mockResolvedValueOnce(place(...KLCC)).mockResolvedValueOnce(Response.json({ features: [] }));
    expect(await send("KLCC", "Atlantis")).toMatchObject({ status: 404, code: "not_found" });

    fetchMock
      .mockResolvedValueOnce(place(...KLCC))
      .mockResolvedValueOnce(place(101.95, 2.7))
      .mockResolvedValueOnce(matrix(300, 600, 900))
      .mockResolvedValueOnce(Response.json({ durations: [[null]], distances: [[null]] }));
    expect(await send("KLCC", "Far away")).toMatchObject({ status: 404, code: "no_route" });
  });

  it("reports service failures", async () => {
    fetchMock.mockResolvedValue(new Response("no", { status: 500 }));
    expect(await send("KLCC", "Office")).toMatchObject({ status: 503, code: "unavailable" });
  });

  it("limits each client to 20 a minute", async () => {
    vi.stubEnv("ORS_API_KEY", "");
    for (let index = 0; index < 20; index++) await send("KLCC", "Office");
    const response = await commute(
      new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ from: "KLCC", to: "Office" }) }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("summarise", () => {
  const from = { lat: 3.1, lon: 101.6 };
  const near = (metres: number) => ({ lat: 3.1 + metres / 111_195, lon: 101.6 });

  it("counts each kind and finds the closest", () => {
    const result = summarise(
      {
        elements: [
          { type: "node", ...near(120), tags: { amenity: "cafe" } },
          { type: "way", center: near(40), tags: { amenity: "food_court" } },
          { type: "node", ...near(300), tags: { shop: "supermarket" } },
          { type: "node", ...near(200), tags: { amenity: "pharmacy" } },
          { type: "node", ...near(900), tags: { amenity: "restaurant" } },
          { type: "node", ...near(10), tags: { amenity: "bank" } },
          { type: "way", tags: { amenity: "clinic" } },
          null,
        ],
      },
      from,
    );
    expect(result).toEqual({
      food: { count: 2, metres: 40 },
      shop: { count: 1, metres: 300 },
      laundry: { count: 0, metres: null },
      clinic: { count: 1, metres: 200 },
    });
  });

  it("rejects odd and timed out replies", () => {
    expect(() => summarise({ odd: true }, from)).toThrow();
    expect(() => summarise(null, from)).toThrow();
    expect(() => summarise({ elements: [], remark: "runtime error: Query timed out" }, from)).toThrow();
  });

  it("builds one query for every kind", () => {
    const query = overpassQuery(from);
    expect(query).toContain("around:500,3.1,101.6");
    expect(query).toContain('["shop"~"^(laundry|dry_cleaning)$"]');
    expect(query).toMatch(/out center qt;$/);
  });

  it("turns metres into minutes on foot", () => {
    expect(walkMinutes(0)).toBe(1);
    expect(walkMinutes(240)).toBe(3);
  });
});

describe("POST /api/nearby", () => {
  const send = (area: unknown) => post(nearby, { area });
  const overpass = (elements: unknown[]) => Response.json({ elements });

  it("rejects bad input and a missing key", async () => {
    expect(await send("")).toMatchObject({ status: 400, code: "no_area" });
    expect(await send("a".repeat(101))).toMatchObject({ status: 400, code: "no_area" });
    vi.stubEnv("ORS_API_KEY", "");
    expect(await send("Bangsar")).toMatchObject({ status: 503, code: "no_key" });
  });

  it("asks Overpass once an hour for the same spot", async () => {
    fetchMock
      .mockResolvedValueOnce(place(...KLCC, "KLCC"))
      .mockResolvedValueOnce(overpass([{ type: "node", lat: 3.159, lon: 101.7133, tags: { shop: "laundry" } }]))
      .mockResolvedValueOnce(place(...KLCC, "KLCC"));
    const first = await send("KLCC");
    expect(first).toMatchObject({ status: 200, body: { from: "KLCC", places: { laundry: { count: 1 } } } });
    expect(await send("klcc")).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://overpass-api.de/api/interpreter");
    expect(init.headers["User-Agent"]).toBe("room-rental-checker");
    expect(String(init.body)).toContain("data=");
  });

  it("reports unknown areas and service failures", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ features: [] }));
    expect(await send("Atlantis")).toMatchObject({ status: 404, code: "not_found" });
    fetchMock.mockResolvedValueOnce(place(...KLCC)).mockResolvedValueOnce(new Response("busy", { status: 504 }));
    expect(await send("KLCC")).toMatchObject({ status: 503, code: "unavailable" });
    fetchMock.mockResolvedValueOnce(place(...KLCC)).mockResolvedValueOnce(new Response("<?xml?>"));
    expect(await send("KLCC")).toMatchObject({ status: 503, code: "unavailable" });
  });
});

describe("fits", () => {
  it.each([
    ["Bangsar", "Bangsar Baru, Kuala Lumpur, Malaysia"],
    ["SS15, Subang Jaya", "POS Malaysia SS15, Petaling Jaya, SGR, Malaysia"],
    ["Jalan Klang Lama, Kuala Lumpur", "Jalan Klang Lama, Kuala Lumpur, Malaysia"],
    ["Residensi Vyne", "Residensi Vyne, Kuala Lumpur, Malaysia"],
    ["Taman Tun Dr Ismail", "Taman Tun Dr Ismail, Kuala Lumpur"],
    ["puchong", "Puchong, SGR, Malaysia"],
  ])("accepts %j as %j", (area, label) => {
    expect(fits(area, label)).toBe(true);
  });

  it.each([
    ["Ipoh", "Jalan Ipoh, Kuala Lumpur, Malaysia"],
    ["Penang", "Jalan Penang, Seremban, NSN, Malaysia"],
    ["Johor Bahru", "Kafe Sarawak Johor, Kuala Lumpur, Malaysia"],
    ["Taman Connaught", "Taman Sri Kundang, SGR, Malaysia"],
  ])("rejects %j as %j", (area, label) => {
    expect(fits(area, label)).toBe(false);
  });
});

it("rejects a station named after a street when the ad names a town", () => {
  expect(fits("Ipoh", "PY15 Jalan Ipoh, Kuala Lumpur, Malaysia")).toBe(false);
});
