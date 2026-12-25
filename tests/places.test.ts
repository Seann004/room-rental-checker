import { describe, expect, it } from "vitest";
import { fits } from "@/lib/ors";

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
