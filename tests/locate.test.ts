import { afterEach, describe, expect, it, vi } from "vitest";
import { locate, matchStation, pointFromLink, readPlace } from "@/lib/locate";
import { findHints } from "@/lib/place";

const where = (area: string, link = "", stations: string[] = []) => ({ area, link, stations, pin: null });
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
afterEach(() => fetchMock.mockReset());

describe("findHints", () => {
  it("finds a map link and the stations the ad names", () => {
    expect(
      findHints("Near MRT Taman Connaught and LRT Cheras. Location: https://maps.app.goo.gl/AbC123 WhatsApp me"),
    ).toEqual({
      link: "https://maps.app.goo.gl/AbC123",
      stations: ["Taman Connaught and LRT Cheras", "Cheras"],
      pin: null,
    });
  });

  it.each([
    "https://www.google.com/maps/place/Residensi+Vyne/@3.0819,101.7105,17z",
    "https://goo.gl/maps/xyz",
    "https://maps.google.com/?q=3.1,101.6",
    "https://waze.com/ul?ll=3.1,101.6",
  ])("finds %s", (link) => {
    expect(findHints(`Room here ${link}.`).link).toBe(link.replace(/\.$/, ""));
  });

  it("finds nothing in a plain ad", () => {
    expect(findHints("Room in Bangsar, RM 800")).toEqual({
      link: null,
      stations: [],
      pin: null,
    });
  });
});

describe("pointFromLink", () => {
  it("prefers the place pin to the map centre", () => {
    expect(
      pointFromLink("https://www.google.com/maps/place/X/@3.2,101.7,17z/data=!3m1!4b1!4m6!3m5!3d3.0819!4d101.7105"),
    ).toEqual({ lat: 3.0819, lon: 101.7105 });
  });

  it.each([
    ["https://www.google.com/maps/@3.1579,101.7116,15z", { lat: 3.1579, lon: 101.7116 }],
    ["https://maps.google.com/?q=3.1,101.6", { lat: 3.1, lon: 101.6 }],
    ["https://www.google.com/maps/search/?api=1&query=3.05%2C101.58", { lat: 3.05, lon: 101.58 }],
    ["https://waze.com/ul?ll=3.12,101.65&navigate=yes", { lat: 3.12, lon: 101.65 }],
  ])("reads %s", (link, point) => {
    expect(pointFromLink(link)).toEqual(point);
  });

  it("ignores places outside the Klang Valley and links without a place", () => {
    expect(pointFromLink("https://www.google.com/maps/@5.4141,100.3288,15z")).toBeNull();
    expect(pointFromLink("https://maps.app.goo.gl/AbC123")).toBeNull();
  });
});

describe("matchStation", () => {
  it("matches the longest station name at the start of a hint", () => {
    expect(matchStation(["Taman Connaught and"])).toMatchObject({
      name: "Taman Connaught",
      line: "MRT Kajang Line",
    });
    expect(matchStation(["Pusat Bandar Puchong, 5 min"])).toMatchObject({
      name: "Pusat Bandar Puchong",
    });
  });

  it("uses the new station names", () => {
    expect(matchStation(["PWTC"])).toMatchObject({ name: "WTC KL" });
  });

  it("matches nothing unknown", () => {
    expect(matchStation(["somewhere nice"])).toBeNull();
    expect(matchStation([])).toBeNull();
  });
});

describe("readPlace", () => {
  it("keeps only short text", () => {
    expect(readPlace({ link: " https://x ", stations: ["A", 5, "", "B", "C", "D"] })).toEqual({
      area: "",
      link: "https://x",
      stations: ["A", "B", "C"],
      pin: null,
    });
    expect(readPlace(null)).toEqual({ area: "", link: "", stations: [], pin: null });
  });
});

describe("locate", () => {
  it("follows a short link to its place", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: {
          location: "https://www.google.com/maps/place/X/@3.0819,101.7105,17z",
        },
      }),
    );
    expect(await locate(where("Bangsar", "https://maps.app.goo.gl/AbC123"), "key")).toEqual({
      lat: 3.0819,
      lon: 101.7105,
      label: "the map link in the ad",
      precise: true,
    });
  });

  it("does not follow links to other sites", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ features: [] }));
    expect(await locate(where("Bangsar", "https://maps.example.com/x"), "key")).toBeNull();
    expect(String(fetchMock.mock.calls[0][0])).toContain("pelias");
  });

  const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });
  const short = "https://maps.app.goo.gl/AbC123";
  const spot = "/maps/@3.0819,101.7105,17z";

  it.each([
    "https://google.evil.com",
    "https://www.google.com.evil.com",
    "https://evilgoogle.com",
    "https://google.com.de",
    "https://google.com@evil.com",
    "https://evil.google.com",
    "https://evil.goo.gl",
    "https://waze.com.evil.com",
    "https://google.com:8443",
    "http://www.google.com",
    "http://127.0.0.1",
  ])("stops at a redirect to %s", async (host) => {
    fetchMock.mockResolvedValueOnce(redirect(host + spot));
    expect(await locate(where("", short), "key")).toBeNull();
    fetchMock.mockResolvedValueOnce(redirect(`${host}/x`));
    expect(await locate(where("", short), "key")).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([short, short]);
  });

  it.each([
    "https://google.com",
    "https://maps.google.com",
    "https://www.google.com.my",
    "https://maps.google.com.sg",
    "https://www.google.co.id",
    "https://www.waze.com",
  ])("accepts a redirect to %s", async (host) => {
    fetchMock.mockResolvedValueOnce(redirect(host + spot));
    expect(await locate(where("", short), "key")).toMatchObject({ lat: 3.0819, precise: true });
  });

  it("checks later hops and stops after three", async () => {
    fetchMock.mockResolvedValueOnce(redirect("https://www.google.com/url")).mockResolvedValueOnce(redirect("https://evil.com" + spot));
    expect(await locate(where("", short), "key")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => redirect(short));
    expect(await locate(where("", short), "key")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("reads an old http link without fetching it", async () => {
    expect(await locate(where("", "http://maps.google.com/?q=3.1,101.6"), "key")).toMatchObject({ lat: 3.1 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to the area when the link has no place", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 })).mockResolvedValueOnce(
      Response.json({
        features: [
          {
            geometry: { coordinates: [101.67, 3.13] },
            properties: {
              label: "Bangsar Baru, Kuala Lumpur",
              layer: "neighbourhood",
            },
          },
        ],
      }),
    );
    expect(await locate(where("Bangsar", "https://maps.app.goo.gl/AbC123"), "key")).toMatchObject({ precise: false });
  });

  it("marks a building as exact and a fallback as rough", async () => {
    const feature = (label: string, layer: string) => ({
      geometry: { coordinates: [101.7, 3.1] },
      properties: { label, layer },
    });
    fetchMock.mockResolvedValueOnce(
      Response.json({
        features: [feature("Residensi Vyne, Kuala Lumpur", "venue")],
      }),
    );
    expect(await locate(where("Residensi Vyne", ""), "key")).toMatchObject({
      precise: true,
    });
    fetchMock
      .mockResolvedValueOnce(
        Response.json({
          features: [feature("Residensi Vyne, Kuala Lumpur", "venue")],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          features: [feature("Cheras, Kuala Lumpur", "locality")],
        }),
      );
    expect(await locate(where("Taman Connaught, Cheras", ""), "key")).toMatchObject({
      label: "Cheras, Kuala Lumpur",
      precise: false,
    });
  });
});

describe("locate with a named station", () => {
  const area = (label: string, layer: string, coordinates = [101.75, 3.08]) =>
    Response.json({ features: [{ geometry: { coordinates }, properties: { label, layer } }] });

  it("places the room at the station when only the area is known", async () => {
    fetchMock.mockResolvedValueOnce(area("Cheras, Selangor", "locality"));
    expect(await locate(where("Cheras", "", ["Taman Connaught"]), "key")).toMatchObject({
      label: "Taman Connaught station",
      precise: false,
      station: { name: "Taman Connaught" },
    });
  });

  it("keeps an exact place over the station", async () => {
    fetchMock.mockResolvedValueOnce(area("Residensi Vyne, Kuala Lumpur", "venue"));
    expect(await locate(where("Residensi Vyne", "", ["Taman Connaught"]), "key")).toMatchObject({ precise: true });
  });

  it("ignores a named station far from the area", async () => {
    fetchMock.mockResolvedValueOnce(area("Rawang, Selangor", "locality", [101.58, 3.32]));
    expect(await locate(where("Rawang", "", ["Taman Connaught"]), "key")).toMatchObject({ label: "Rawang, Selangor" });
  });

  it("uses the station when the area is not found", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ features: [] }));
    expect(await locate(where("Taman Connaught", "", ["Taman Connaught"]), "key")).toMatchObject({ precise: false });
  });
});

describe("pins", () => {
  it("reads a pin inside the Klang Valley only", () => {
    expect(readPlace({ pin: { lat: 3.1, lon: 101.7 } }).pin).toEqual({ lat: 3.1, lon: 101.7 });
    expect(readPlace({ pin: { lat: 5.4, lon: 100.3 } }).pin).toBeNull();
    expect(readPlace({ pin: { lat: "3.1", lon: 101.7 } }).pin).toBeNull();
    expect(readPlace({ pin: { lat: NaN, lon: 101.7 } }).pin).toBeNull();
  });

  it("puts a pin before everything else", async () => {
    const place = await locate(
      { ...where("Bangsar", "https://maps.app.goo.gl/x"), pin: { lat: 3.1, lon: 101.7 } },
      "key",
    );
    expect(place).toEqual({ lat: 3.1, lon: 101.7, label: "your pin", precise: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
