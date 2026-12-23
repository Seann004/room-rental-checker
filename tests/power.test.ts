import { describe, expect, it } from "vitest";
import { estimatePower, houseBill } from "@/lib/power";

describe("houseBill", () => {
  it("gives the full rebate to small users", () => {
    expect(houseBill(200)).toBeCloseTo(200 * (0.4443 - 0.25), 2);
  });

  it("adds the retail charge, SST and KWTBB above 600 kWh", () => {
    const charges = 1200 * 0.4443;
    expect(houseBill(1200)).toBeCloseTo(charges * 1.016 + 10 + 600 * 0.4443 * 0.08, 2);
  });

  it("charges the higher energy rate above 1,500 kWh", () => {
    expect(houseBill(1600) / 1600).toBeGreaterThan(houseBill(1500) / 1500);
  });
});

describe("estimatePower", () => {
  it("grows with aircond hours", () => {
    const none = estimatePower({ aircondHours: 0, housemates: 4 });
    const night = estimatePower({ aircondHours: 8, housemates: 4 });
    expect(night.rm).toBeGreaterThan(none.rm);
    expect(night.kwh).toBe(Math.round(((4 * (8 * 0.85 + 2.5) + 1.2) * 30) / 4));
  });

  it("gives a range around the estimate", () => {
    const cost = estimatePower({ aircondHours: 8, housemates: 4 });
    expect(cost.low).toBeLessThan(cost.rm);
    expect(cost.high).toBeGreaterThan(cost.rm);
    expect(cost.rm).toBeGreaterThan(80);
    expect(cost.rm).toBeLessThan(200);
  });

  it("clamps odd inputs", () => {
    expect(estimatePower({ aircondHours: 30, housemates: 0 })).toEqual(
      estimatePower({ aircondHours: 12, housemates: 1 }),
    );
  });
});
