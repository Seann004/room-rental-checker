import { describe, expect, it } from "vitest";
import { getCheaper, getCheapest, getMonthly, getMoveIn, getYearCost, walkHours } from "@/lib/compare";
import type { Details } from "@/lib/types";

const room: Details = {
  rent: 650,
  area: "Bangsar",
  roomType: "single",
  utilities: "yes",
  security: { value: 2, unit: "months" },
  advance: { value: 1, unit: "months" },
  utilityDeposit: { value: 0.5, unit: "months" },
  tenancyMonths: 24,
  claimedWalkMin: null,
};
const cheaper = (a: Partial<Details>, b: Partial<Details>) =>
  getCheaper(getYearCost({ ...room, ...a }), getYearCost({ ...room, ...b }));

describe("getMonthly", () => {
  it("adds utilities unless they are included", () => {
    expect(getMonthly(room)).toEqual({ low: 650, high: 650 });
    expect(getMonthly({ ...room, utilities: "no" })).toEqual({ low: 750, high: 900 });
    expect(getMonthly({ ...room, utilities: "unknown" })).toEqual({ low: 650, high: 900 });
    expect(getMonthly({ ...room, rent: null })).toBeNull();
  });
});

describe("getYearCost", () => {
  it("adds rent and 12 month stamp duty when utilities are included", () => {
    expect(getYearCost(room)).toEqual({ low: 7832, high: 7832, rent: 7800, utilities: { low: 0, high: 0 }, stampDuty: 32 });
  });

  it("gives a range when utilities are not included", () => {
    expect(getYearCost({ ...room, utilities: "no" })).toMatchObject({ low: 9032, high: 10832 });
  });

  it("starts from zero when utilities are unknown, as they may be included", () => {
    expect(getYearCost({ ...room, utilities: "unknown" })).toMatchObject({ low: 7832, high: 10832 });
  });

  it("leaves deposits out", () => {
    expect(getYearCost({ ...room, security: null, advance: null, utilityDeposit: null })).toEqual(getYearCost(room));
  });

  it("is unknown without rent", () => {
    expect(getYearCost({ ...room, rent: null })).toBeNull();
  });
});

describe("getCheaper", () => {
  it("names a room only when the ranges are apart", () => {
    expect(cheaper({}, { utilities: "no" })).toBe("a");
    expect(cheaper({ rent: 900 }, {})).toBe("b");
    expect(cheaper({ utilities: "no" }, { rent: 1000, utilities: "no" })).toBe("a");
  });

  it("is too close when the ranges overlap or touch", () => {
    expect(cheaper({ rent: 800 }, { utilities: "no" })).toBe("close");
    expect(cheaper({ utilities: "no" }, { rent: 700, utilities: "unknown" })).toBe("close");
    expect(cheaper({ rent: 700 }, { utilities: "unknown" })).toBe("close");
    expect(cheaper({}, {})).toBe("close");
    expect(getCheaper({ low: 1, high: 5 }, { low: 5, high: 9 })).toBe("close");
  });

  it("is unknown when a cost is missing", () => {
    expect(cheaper({ rent: null }, {})).toBe("unknown");
    expect(cheaper({}, { rent: null })).toBe("unknown");
  });
});

describe("getMoveIn", () => {
  it("adds the parts and shows the deposits", () => {
    expect(getMoveIn(room)).toEqual({ total: 2275, partial: false, deposits: 1625 });
  });

  it("marks missing parts", () => {
    expect(getMoveIn({ ...room, utilityDeposit: null })).toEqual({ total: 1950, partial: true, deposits: 1300 });
    expect(getMoveIn({ ...room, security: null, utilityDeposit: null })).toEqual({ total: 650, partial: true, deposits: null });
  });

  it("is unknown, not zero, when every part is missing", () => {
    expect(getMoveIn({ ...room, security: null, advance: null, utilityDeposit: null })).toBeNull();
  });
});

it("turns minutes into yearly walking hours", () => {
  expect(walkHours(15)).toBe(110);
  expect(walkHours(13)).toBe(95);
});

describe("getCheapest", () => {
  const range = (low: number, high = low) => ({ low, high });

  it("names one room when its range is below every other", () => {
    expect(getCheapest([range(9000, 11000), range(7000), range(8000)])).toEqual([1]);
  });

  it("names the rooms whose ranges overlap at the bottom", () => {
    expect(getCheapest([range(12600, 14400), range(7200), range(6600, 9600)])).toEqual([1, 2]);
  });

  it("calls it close when every range overlaps", () => {
    expect(getCheapest([range(7000, 9000), range(8000)])).toEqual([0, 1]);
  });

  it("treats equal costs as a tie", () => {
    expect(getCheapest([range(7200), range(7200), range(9000)])).toEqual([0, 1]);
  });

  it("needs every cost", () => {
    expect(getCheapest([range(7200), null])).toBeNull();
    expect(getCheapest([])).toBeNull();
  });

  it("handles a single room", () => {
    expect(getCheapest([range(7200)])).toEqual([0]);
  });
});
