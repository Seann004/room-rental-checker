import { describe, expect, it } from "vitest";
import { getMissing } from "@/lib/questions";
import type { Details, Warning } from "@/lib/types";
import { getVerdict } from "@/lib/verdict";

const warning: Warning = { id: "pay-first", title: "", reason: "", phrase: "" };
const full: Details = {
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

describe("getVerdict", () => {
  it("puts warnings before the checks", () => {
    expect(getVerdict([warning], 3)).toBe("Don't pay yet: 1 warning sign");
    expect(getVerdict([warning, warning], 0)).toBe("Don't pay yet: 2 warning signs");
  });

  it("never calls a clean ad fine, only counts the checks", () => {
    expect(getVerdict([], 1)).toBe("Don't pay yet: 1 check left");
    expect(getVerdict([], 4)).toBe("Don't pay yet: 4 checks left");
    expect(getVerdict([], 0)).toBe("All your checks are done");
  });
});

describe("getMissing", () => {
  it("names what the ad leaves out, including the rent", () => {
    expect(getMissing(full)).toEqual([]);
    const missing = getMissing({ ...full, rent: null, security: null });
    expect(missing.map(({ label }) => label)).toEqual(["rent", "security deposit"]);
  });
});
