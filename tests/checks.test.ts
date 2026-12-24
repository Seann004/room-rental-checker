import { describe, expect, it } from "vitest";
import { getCosts } from "@/lib/costs";
import { parseAd } from "@/lib/parse";
import { comparePrice } from "@/lib/price";
import { getQuestions } from "@/lib/questions";
import { nearestStations } from "@/lib/stations";
import type { Details, Listing } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { ads } from "./ads";

const base: Details = {
  rent: 650,
  area: "Bangsar",
  roomType: "single",
  utilities: "yes",
  security: { value: 2, unit: "months" },
  advance: { value: 1, unit: "months" },
  utilityDeposit: { value: 0.5, unit: "months" },
  tenancyMonths: 12,
  claimedWalkMin: null,
};

// Made up rents, used only to test the maths.
const listings: Listing[] = [500, 900, 600, 800, 700].map((rent, index) => ({
  area: "bangsar",
  roomType: "single",
  rent,
  seenOn: `2026-01-0${index + 1}`,
  source: "test",
}));

const warningIds = (text: string) => {
  const details = parseAd(text);
  return findWarnings(text, details, comparePrice(details, [])).map((warning) => warning.id);
};

describe("comparePrice", () => {
  it("uses listings only when there are five", () => {
    expect(comparePrice(base, listings.slice(0, 4)).kind).toBe("guide");
    expect(comparePrice(base, listings)).toEqual({
      kind: "listings",
      median: 700,
      low: 500,
      high: 900,
      count: 5,
      diff: -50,
      updated: "2026-01-05",
    });
  });

  it("averages the middle two rents for an even count", () => {
    const six = [...listings, { ...listings[0], rent: 1000 }];
    expect(comparePrice(base, six)).toMatchObject({ median: 750, count: 6 });
  });

  it.each([
    [699, "below"],
    [700, "within"],
    [1000, "within"],
    [1001, "above"],
  ])("places RM%i %s the guide", (rent, position) => {
    expect(comparePrice({ ...base, rent }, [])).toMatchObject({ kind: "guide", position });
  });

  it.each([
    [{ roomType: "medium" as const }, 700, 1400, "single to master rooms"],
    [{ area: "Cheras" }, 550, 1000, "all of the Klang Valley"],
    [{ area: "Somewhere else", roomType: "master" as const }, 700, 1400, "all of the Klang Valley"],
    [{ area: "Kajang", roomType: "medium" as const }, 550, 1100, "single to master rooms"],
    [{ area: "Cheras", roomType: "medium" as const }, 550, 1400, "single to master rooms, all of the Klang Valley"],
  ])("widens the guide for %o", (change, low, high, basis) => {
    expect(comparePrice({ ...base, ...change }, [])).toMatchObject({ kind: "guide", low, high, basis });
  });

  it("says nothing extra when the guide fits exactly", () => {
    expect(comparePrice(base, [])).toMatchObject({ basis: "" });
  });

  it.each([{ area: null }, { rent: null }, { roomType: "studio" as const }, { roomType: "unknown" as const }])(
    "has no result for %o",
    (change) => {
      expect(comparePrice({ ...base, ...change }, [])).toEqual({ kind: "none" });
    },
  );
});

describe("getCosts", () => {
  it("adds the deposit parts and keeps duty separate", () => {
    expect(getCosts(base)).toEqual({
      security: 1300,
      advance: 650,
      utilityDeposit: 325,
      otherDeposit: null,
      moveIn: 2275,
      stampDuty: 32,
      moveInPartial: false,
    });
  });

  it("marks a partial total", () => {
    const costs = getCosts({ ...base, security: { value: 500, unit: "rm" }, utilityDeposit: null });
    expect(costs).toMatchObject({ security: 500, moveIn: 1150, moveInPartial: true });
  });

  it.each([
    [650, null, null],
    [100, 12, 10],
    [650, 13, 96],
    [650, 36, 96],
    [650, 60, 160],
    [650, 61, 224],
  ])("estimates duty for RM%i over %s months", (rent, tenancyMonths, duty) => {
    expect(getCosts({ ...base, rent, tenancyMonths }).stampDuty).toBe(duty);
  });
});

describe("findWarnings", () => {
  it("finds every sign in a suspicious ad", () => {
    expect(warningIds(ads.englishPayFirst)).toEqual(["pay-first", "overseas", "low-rent", "urgent"]);
  });

  it("finds Malay and Chinese pay first phrases", () => {
    expect(warningIds(ads.malayMaster)).toEqual(["pay-first"]);
    expect(warningIds(ads.chineseMaster)).toEqual(["pay-first"]);
  });

  it.each([
    ads.englishSingle,
    ads.englishMaster,
    ads.malaySingle,
    ads.chineseSingle,
    ads.mixedMedium,
    ads.viewFirst,
    "看房后付款，不用先付订金",
    "No need to pay first. Do not pay before viewing",
    "View first, then pay first month rent",
    "Deposit before moving in, viewing anytime",
    "No viewing fee. No agent fee. WhatsApp me. Deposit 1+1",
    "Overseas students welcome",
    "Urgent, room available now",
    "Property agent REN 12345",
  ])("stays quiet for %s", (text) => {
    expect(warningIds(text)).toEqual([]);
  });

  it.each([
    ["No viewing, photos are enough", "no-viewing"],
    ["No viewing before payment", "pay-first"],
    ["Registered property agent, message me", "agent-no-number"],
    ["屋主在国外", "overseas"],
  ])("flags %s", (text, id) => {
    expect(warningIds(text)).toEqual([id]);
  });

  it("shows the matched phrase and uses the 60% cutoff", () => {
    const price = comparePrice({ ...base, rent: 419 }, []);
    expect(findWarnings("", { ...base, rent: 419 }, price)[0]).toMatchObject({ id: "low-rent", phrase: "RM 419" });
    expect(findWarnings("", { ...base, rent: 420 }, price)).toEqual([]);
    expect(findWarnings("Please pay first", base, { kind: "none" })[0].phrase).toBe("pay first");
  });
});

describe("warning wording", () => {
  const ids = (text: string) => findWarnings(text, parseAd(text), { kind: "none" }).map(({ id }) => id);

  it.each([
    ["Transfer deposit first then I send the key", "pay-first"],
    ["Pay deposit first to book viewing", "pay-first"],
    ["Viewing only after deposit is paid", "pay-first"],
    ["Overseas owner", "overseas"],
  ])("flags %s", (text, id) => expect(ids(text)).toEqual([id]));

  it.each([
    "Cannot view after 9pm",
    "Owner not overseas",
    "property agent please don't call",
    "I am a property agent, REN: E12345",
    "No need to pay deposit first",
    "Viewing after 6pm, deposit 2+1",
    "Pay deposit after viewing",
  ])("does not flag %s", (text) => expect(ids(text)).toEqual([]));
});

describe("getQuestions", () => {
  it("adds one question per missing detail", () => {
    expect(getQuestions(base)).toHaveLength(4);
    expect(getQuestions({ ...base, utilities: "unknown", tenancyMonths: null })).toHaveLength(6);
  });
});

describe("nearestStations", () => {
  it("orders by distance without repeats and applies new names", () => {
    const names = nearestStations({ lat: 3.166333, lon: 101.693586 }).map((station) => station.name);
    expect(names[0]).toBe("WTC KL");
    expect(new Set(names).size).toBe(3);
    expect(nearestStations({ lat: 3.138743, lon: 101.699268 })[0].name).toBe("Merdeka 118");
  });

  it("returns nothing beyond 5 km", () => {
    expect(nearestStations({ lat: 2.7, lon: 101.3 })).toEqual([]);
  });
});
