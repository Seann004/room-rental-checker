import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as extract } from "@/app/api/extract/route";
import { POST as walk } from "@/app/api/walk/route";
import { resetLimits } from "@/lib/limit";
import { ads } from "./ads";

const fetchMock = vi.fn();

beforeEach(() => {
  resetLimits();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GEMINI_MODEL", "");
  vi.stubEnv("ORS_API_KEY", "");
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

function sendAd(fields: Record<string, string | File>) {
  const form = new FormData();
  Object.entries(fields).forEach(([name, value]) => form.set(name, value));
  return extract(new Request("http://localhost/api/extract", { method: "POST", body: form })).then(read);
}

function sendArea(area: unknown, extra: object = {}) {
  return walk(new Request("http://localhost/api/walk", { method: "POST", body: JSON.stringify({ area, ...extra }) })).then(
    read,
  );
}

const png = (size = 8) => {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47]);
  return new File([bytes], "ad.png", { type: "image/png" });
};

const geminiReply = (data: unknown) =>
  Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] });

describe("POST /api/extract", () => {
  it("uses the rules without a key", async () => {
    const { status, body } = await sendAd({ text: ads.englishSingle });
    expect(status).toBe(200);
    expect(body).toMatchObject({ method: "rules", adText: ads.englishSingle, quotes: [], details: { rent: 850 } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects bad input", async () => {
    expect(await sendAd({ text: "  " })).toMatchObject({ status: 400, code: "empty" });
    expect(await sendAd({ text: "a".repeat(5001) })).toMatchObject({ status: 400, code: "too_long" });
    const fake = new File(["hello"], "ad.png", { type: "image/png" });
    expect(await sendAd({ image: fake })).toMatchObject({ status: 400, code: "bad_file" });
    expect(await sendAd({ image: png(4 * 1024 * 1024 + 1) })).toMatchObject({ status: 400, code: "bad_file" });
    expect(await sendAd({ image: png() })).toMatchObject({ status: 422, code: "no_key" });
  });

  it("stops calling Gemini when today's calls are used up", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    vi.stubEnv("GEMINI_DAILY_LIMIT", "0");
    expect(await sendAd({ text: ads.englishSingle })).toMatchObject({ status: 200, body: { method: "rules" } });
    expect(await sendAd({ image: png() })).toMatchObject({ status: 429, code: "daily_limit" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks Gemini values and hides phone numbers", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockResolvedValue(
      geminiReply({
        rent: -5,
        area: "bangsar",
        roomType: "castle",
        utilities: "yes",
        security: { value: 2, unit: "months" },
        advance: { value: "1", unit: "months" },
        tenancyMonths: 12,
      }),
    );
    const { body } = await sendAd({ text: "Room, call 012-345 6789" });
    expect(body).toMatchObject({
      method: "gemini",
      adText: "Room, call 012-345 6789",
      details: {
        rent: null,
        area: "Bangsar",
        roomType: "unknown",
        utilities: "yes",
        security: { value: 2, unit: "months" },
        advance: null,
        utilityDeposit: null,
        tenancyMonths: 12,
      },
    });
    expect(fetchMock.mock.calls[0][1].body).not.toContain("6789");
  });

  it("keeps an exact area from Gemini", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(geminiReply({ rent: 680, area: "SS15, Subang Jaya", adText: "x" }));
    expect(await sendAd({ text: "Room RM680 SS15" })).toMatchObject({ body: { details: { area: "SS15, Subang Jaya" } } });
  });

  it("fills details Gemini left out from the rules", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(geminiReply({ rent: null, area: "Kajang", roomType: "unknown", adText: "x" }));
    expect(await sendAd({ text: ads.malaySingle })).toMatchObject({
      status: 200,
      body: { method: "gemini", details: { rent: 550, area: "Kajang", roomType: "single", tenancyMonths: 6 } },
    });
  });

  it("returns only quotes that are in the ad", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    const text = "Room RM600, call 012-345 6789. Owner is working in Oslo.";
    const good = { id: "overseas", phrase: "Owner is working in Oslo" };
    fetchMock.mockResolvedValueOnce(
      geminiReply({ rent: 600, quotes: [good, { id: "pay-first", phrase: "pay before you view" }, { id: "made-up", phrase: "Room RM600" }, null] }),
    );
    expect((await sendAd({ text })).body.quotes).toEqual([good]);
    fetchMock.mockResolvedValueOnce(geminiReply({ rent: 600, quotes: "none" }));
    expect(await sendAd({ text })).toMatchObject({ status: 200, body: { method: "gemini", quotes: [] } });
    fetchMock.mockResolvedValueOnce(geminiReply({ rent: 600, adText: text, quotes: [good] }));
    expect((await sendAd({ image: png() })).body.quotes).toEqual([good]);
    expect(fetchMock.mock.calls[0][1].body).toContain("keys-remote");
  });

  it("falls back to the rules when Gemini fails", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockRejectedValue(new Error("down"));
    expect(await sendAd({ text: ads.malaySingle })).toMatchObject({
      status: 200,
      body: { method: "rules", quotes: [], details: { rent: 550 } },
    });
  });

  it("reads a screenshot and reports an unreadable one", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(geminiReply({ rent: 700, adText: "Room RM700" }));
    expect(await sendAd({ image: png(), text: "ignored" })).toMatchObject({
      status: 200,
      body: { adText: "Room RM700", details: { rent: 700 } },
    });
    fetchMock.mockResolvedValueOnce(geminiReply({ rent: 700, adText: "" }));
    expect(await sendAd({ image: png() })).toMatchObject({ status: 502, code: "unreadable" });
  });
});

describe("POST /api/walk", () => {
  // Point sits on KLCC station so the station order is known.
  const feature = (label: string, coordinates = [101.713287, 3.158935]) => ({ geometry: { coordinates }, properties: { label } });
  const place = (coordinates = [101.713287, 3.158935], label = "KLCC, Kuala Lumpur") =>
    Response.json({ features: [feature(label, coordinates)] });

  it("handles a missing area and a missing key", async () => {
    expect(await sendArea("")).toMatchObject({ status: 400, code: "no_area" });
    expect(await sendArea("a".repeat(101))).toMatchObject({ status: 400, code: "no_area" });
    expect(await sendArea("Bangsar")).toMatchObject({ status: 503, code: "no_key" });
  });

  it("returns the quickest walk and skips null times", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock
      .mockResolvedValueOnce(place())
      .mockResolvedValueOnce(Response.json({ durations: [[null, 600, 420]], distances: [[null, 800, 560.4]] }));
    const { status, body } = await sendArea("KLCC");
    expect(status).toBe(200);
    expect(body).toMatchObject({ minutes: 7, metres: 560, from: "KLCC, Kuala Lumpur" });
    expect(body.station).not.toBe("KLCC");
  });

  it("reports when no station can be reached", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(Response.json({ features: [] }));
    expect(await sendArea("Nowhere")).toMatchObject({ status: 404, code: "no_station" });
    fetchMock.mockResolvedValueOnce(place([110.35, 1.55], "Kuching, Sarawak"));
    expect(await sendArea("Kuching")).toMatchObject({ status: 404, code: "no_station" });
    fetchMock
      .mockResolvedValueOnce(place())
      .mockResolvedValueOnce(Response.json({ durations: [[null, null, null]], distances: [[null, null, null]] }));
    expect(await sendArea("KLCC")).toMatchObject({ status: 404, code: "no_path" });
  });

  it("also walks to the station the ad names and says how exact the start is", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock
      .mockResolvedValueOnce(Response.json({ features: [{ ...feature("KLCC, Kuala Lumpur"), properties: { label: "KLCC, Kuala Lumpur", layer: "venue" } }] }))
      .mockResolvedValueOnce(Response.json({ durations: [[60, 120, 180, 600]], distances: [[80, 160, 240, 800]] }));
    const { status, body } = await sendArea("KLCC", { stations: ["Pasar Seni, 10 min"] });
    expect(status).toBe(200);
    expect(body).toMatchObject({ station: "KLCC", minutes: 1, precise: true, named: { station: "Pasar Seni", minutes: 10 } });
  });

  it("does not check the walk when only the area and a station are known", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(place([101.75, 3.08], "Cheras, Selangor"));
    const { body } = await sendArea("Cheras", { stations: ["Taman Connaught"] });
    expect(body).toMatchObject({ station: "Taman Connaught", unchecked: true, precise: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("walks from a map link without an area", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(Response.json({ durations: [[60, 120, 180]], distances: [[80, 160, 240]] }));
    const { body } = await sendArea("", { link: "https://www.google.com/maps/@3.158935,101.713287,17z" });
    expect(body).toMatchObject({ from: "the map link in the ad", precise: true });
  });

  it("says when a close station has no short path on the map", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(place()).mockResolvedValueOnce(Response.json({ durations: [[7200, 7300, 7400]], distances: [[9000, 9100, 9200]] }));
    const result = await sendArea("KLCC");
    expect(result).toMatchObject({ status: 404, code: "no_path" });
    expect(result.body.error.message).toContain("km away in a straight line");
  });

  it("names the station the ad gives when there is no short path", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock
      .mockResolvedValueOnce(Response.json({ features: [{ ...feature("KLCC, Kuala Lumpur"), properties: { label: "KLCC, Kuala Lumpur", layer: "venue" } }] }))
      .mockResolvedValueOnce(Response.json({ durations: [[7200, 7300, 7400, 7500]], distances: [[9000, 9100, 9200, 9300]] }));
    const result = await sendArea("KLCC", { stations: ["Pasar Seni"] });
    expect(result.body.error.message).toMatch(/KLCC is 0\.\d km away in a straight line\. The ad names Pasar Seni, \d\.\d km away\./);
    expect(result.body.error.start).toEqual({ lat: expect.any(Number), lon: expect.any(Number) });
  });

  it("treats a walk over 45 min from a close station as no clear path", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(place()).mockResolvedValueOnce(Response.json({ durations: [[46 * 60]], distances: [[4000]] }));
    expect(await sendArea("KLCC")).toMatchObject({ status: 404, code: "no_path" });
    fetchMock.mockResolvedValueOnce(place()).mockResolvedValueOnce(Response.json({ durations: [[45 * 60]], distances: [[3900]] }));
    expect(await sendArea("KLCC")).toMatchObject({ status: 200, body: { minutes: 45 } });
  });

  it("skips a match that is a different place", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(place(undefined, "Jalan Ipoh, Kuala Lumpur, Malaysia"));
    expect(await sendArea("Ipoh")).toMatchObject({ status: 404, code: "no_station" });
    fetchMock
      .mockResolvedValueOnce(Response.json({ features: [feature("Jalan KLCC, Kuala Lumpur"), feature("KLCC, Kuala Lumpur")] }))
      .mockResolvedValueOnce(Response.json({ durations: [[300]], distances: [[400]] }));
    expect(await sendArea("KLCC")).toMatchObject({ status: 200, body: { from: "KLCC, Kuala Lumpur" } });
  });

  it("falls back to the wider area after the comma", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock
      .mockResolvedValueOnce(place(undefined, "Taman Sri Kundang, Selangor"))
      .mockResolvedValueOnce(place(undefined, "Cheras, Kuala Lumpur"))
      .mockResolvedValueOnce(Response.json({ durations: [[300]], distances: [[400]] }));
    expect(await sendArea("Taman Connaught, Cheras")).toMatchObject({ status: 200, body: { from: "Cheras, Kuala Lumpur" } });
  });

  it("reports service failures", async () => {
    vi.stubEnv("ORS_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 500 }));
    expect(await sendArea("KLCC")).toMatchObject({ status: 503, code: "unavailable" });
    fetchMock.mockResolvedValueOnce(place()).mockResolvedValueOnce(Response.json({ odd: true }));
    expect(await sendArea("KLCC")).toMatchObject({ status: 503, code: "unavailable" });
  });
});
