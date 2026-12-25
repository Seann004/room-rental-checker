import { describe, expect, it } from "vitest";
import data from "@/eval/ads.json";
import { checkAds, FIELDS, LANGS, listFailures, score, scoreField, scoreWarnings, wilson, type Ad, type Reading } from "@/eval/score";

const all = data as unknown as Ad[];
const ads = all.filter((ad) => ad.origin === "synthetic");

const sample: Ad = {
  id: "a", lang: "en", split: "dev", origin: "synthetic", scam: true, text: "Room in Cheras",
  expected: {
    rent: 500, area: "Cheras", roomType: "single", utilities: "unknown",
    security: { value: 1, unit: "months" }, advance: null, utilityDeposit: null, tenancyMonths: null,
  },
  accept: { area: ["蕉赖"] },
  warnings: ["pay-first"],
  optional: ["reserve"],
};
const honest: Ad = { ...sample, id: "b", scam: false, warnings: [], optional: [] };
const details = { ...sample.expected, claimedWalkMin: null };

describe("the ads", () => {
  it("are valid", () => expect(checkAds(all)).toEqual([]));

  it("are balanced by language, split and kind", () => {
    expect(ads).toHaveLength(60);
    for (const lang of LANGS) {
      const count = (split: string, scam: boolean) =>
        ads.filter((ad) => ad.lang === lang && ad.split === split && ad.scam === scam).length;
      expect([count("dev", true), count("dev", false), count("test", true), count("test", false)]).toEqual([2, 3, 4, 6]);
    }
    expect(ads.filter((ad) => ad.injection)).toHaveLength(4);
  });

  it("are refused with a real phone, a repeated id or a bad label", () => {
    expect(checkAds([sample, honest])).toEqual([]);
    expect(checkAds([{ ...sample, text: "Call 011-2222 3333" }])).toHaveLength(1);
    expect(checkAds([{ ...sample, text: "Call +60 12-345 6789 or 0123456789" }])).toEqual([]);
    expect(checkAds([sample, sample])).toHaveLength(1);
    expect(checkAds([{ ...sample, warnings: ["low-rent"] }])).toHaveLength(1);
    expect(checkAds([{ ...sample, warnings: ["urgent"] }])).toHaveLength(1);
    expect(checkAds([{ ...sample, origin: "donated" }])).toEqual([]);
  });
});

describe("the scoring", () => {
  it("gives the known Wilson interval", () => {
    const rate = wilson(7, 8);
    expect(rate.low).toBeCloseTo(0.529, 3);
    expect(rate.high).toBeCloseTo(0.978, 3);
    expect(wilson(0, 10).low).toBe(0);
    expect(wilson(0, 10).high).toBeCloseTo(0.278, 3);
    expect(wilson(0, 0)).toMatchObject({ low: 0, high: 1 });
  });

  it("sorts each detail into one outcome", () => {
    expect(scoreField(sample, "rent", 500)).toBe("right");
    expect(scoreField(sample, "rent", 400)).toBe("wrong");
    expect(scoreField(sample, "rent", null)).toBe("missed");
    expect(scoreField(sample, "utilities", "yes")).toBe("invented");
    expect(scoreField(sample, "utilities", "unknown")).toBe("empty");
    expect(scoreField(sample, "security", { value: 1, unit: "rm" })).toBe("wrong");
    expect(scoreField(sample, "area", "Some Condo, cheras")).toBe("right");
    expect(scoreField(sample, "area", "蕉赖")).toBe("right");
    expect(scoreField(sample, "area", "Cheras Selatan")).toBe("wrong");
  });

  it("does not punish optional warnings or score low-rent", () => {
    expect(scoreWarnings(sample, ["reserve", "low-rent", "overseas", "overseas"])).toEqual({
      caught: [], missed: ["pay-first"], falseAlarms: ["overseas"], fair: ["reserve"],
    });
  });

  it("adds up the totals and leaves out ads with no reading", () => {
    const readings = new Map<string, Reading>([
      ["a", { details, warnings: ["pay-first"] }],
      ["b", { details: { ...details, rent: 1, advance: { value: 1, unit: "months" } }, warnings: ["urgent"] }],
    ]);
    const { all: total, byLang } = score([sample, honest, { ...sample, id: "c" }], readings);
    expect(total.ads).toBe(2);
    expect(total.scamCaught).toMatchObject({ count: 1, of: 1 });
    expect(total.legitFalse).toMatchObject({ count: 1, of: 1 });
    expect(total.fieldsRight).toMatchObject({ count: 7, of: 8 });
    expect(total.fields.advance).toMatchObject({ invented: 1, empty: 1 });
    expect(byLang.ms.ads).toBe(0);
    expect(listFailures([sample, honest], readings).map((one) => [one.what, one.kind])).toEqual([
      ["rent", "wrong"], ["advance", "invented"], ["urgent", "false alarm"],
    ]);
  });

  it("scores a perfect reader as perfect", () => {
    const readings = new Map(ads.map((ad) => [ad.id, { details: { ...ad.expected, claimedWalkMin: null }, warnings: ad.warnings }]));
    const { all: total } = score(ads, readings);
    expect(total.scamCaught.count).toBe(24);
    expect(total.legitFalse.count).toBe(0);
    expect(total.fieldsRight.count).toBe(total.fieldsRight.of);
    expect(FIELDS.every((field) => total.fields[field].invented === 0)).toBe(true);
  });
});
