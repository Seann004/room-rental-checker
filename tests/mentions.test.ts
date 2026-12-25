import { describe, expect, it } from "vitest";
import { getMentions, ITEMS, type Item } from "@/lib/mentions";
import { getQuestions } from "@/lib/questions";
import type { Details } from "@/lib/types";
import { ads } from "./ads";

type Expected = Partial<Record<Item, "stated" | "excluded">>;

// Every item left out must be "not mentioned".
const cases: [string, Expected][] = [
  ["Room with queen bed, study table, wardrobe and ceiling fan", { bed: "stated", desk: "stated", wardrobe: "stated", fan: "stated" }],
  ["Aircond room with private bathroom, big window, can cook", { aircond: "stated", bathroom: "stated", window: "stated", kitchen: "stated" }],
  ["No aircond. Has a fan", { aircond: "excluded", fan: "stated" }],
  ["Fan only", { fan: "stated", aircond: "excluded" }],
  ["Non-aircond room, no window", { aircond: "excluded", window: "excluded" }],
  ["Windowless room, unfurnished", { window: "excluded", bed: "excluded", desk: "excluded", wardrobe: "excluded" }],
  ["Fully furnished, aircond", { bed: "stated", desk: "stated", wardrobe: "stated", aircond: "stated" }],
  ["Bilik perabot lengkap", { bed: "stated", desk: "stated", wardrobe: "stated" }],
  ["家私齐全", { bed: "stated", desk: "stated", wardrobe: "stated" }],
  ["Semi furnished room", {}],
  ["Partially furnished room", {}],
  ["Furnished but no wardrobe", { bed: "stated", desk: "stated", wardrobe: "excluded" }],
  ["No bed, desk or wardrobe", { bed: "excluded", desk: "excluded", wardrobe: "excluded" }],
  ["No window, aircond provided", { window: "excluded", aircond: "stated" }],
  ["No window and aircond provided", { window: "excluded", aircond: "stated" }],
  ["No window or aircond", { window: "excluded", aircond: "excluded" }],
  ["Aircond and fan not provided", { aircond: "excluded", fan: "excluded" }],
  ["Bed, fan, aircond: no", { bed: "stated", fan: "stated", aircond: "excluded" }],
  ["No aircond charge", { aircond: "stated" }],
  ["Shared bathroom, no cooking", { bathroom: "excluded", kitchen: "excluded" }],
  ["No sharing bathroom, own toilet", { bathroom: "stated" }],
  ["Smoking: no\nWindow and fan", { window: "stated", fan: "stated" }],
  ["3 bed 2 bath condo, bedroom near dining table. No bed bugs. Exhaust fan", {}],
  ["Maybank a/c no 123, utility deposit RM300", {}],
  ["Electricity by sub meter", { utilities: "excluded" }],
  ["Bilik ada katil, almari, meja dan kipas", { bed: "stated", wardrobe: "stated", desk: "stated", fan: "stated" }],
  ["Bilik tanpa tingkap, kipas sahaja", { window: "excluded", fan: "stated", aircond: "excluded" }],
  ["Tiada katil atau almari. Penghawa dingin ada", { bed: "excluded", wardrobe: "excluded", aircond: "stated" }],
  ["Kipas tiada tingkap", { fan: "stated", window: "excluded" }],
  ["Bilik air kongsi, tak boleh masak", { bathroom: "excluded", kitchen: "excluded" }],
  ["Bilik air sendiri, boleh masak, tak termasuk bil", { bathroom: "stated", kitchen: "stated", utilities: "excluded" }],
  ["没有窗，有空调和风扇", { window: "excluded", aircond: "stated", fan: "stated" }],
  ["有风扇没有窗", { fan: "stated", window: "excluded" }],
  ["无窗、无空调，有床、书桌、衣柜", { window: "excluded", aircond: "excluded", bed: "stated", desk: "stated", wardrobe: "stated" }],
  ["独立卫生间，可煮，包水电", { bathroom: "stated", kitchen: "stated", utilities: "stated" }],
  ["共用浴室，不可煮，只有风扇，没有家具", { bathroom: "excluded", kitchen: "excluded", fan: "stated", aircond: "excluded", bed: "excluded", desk: "excluded", wardrobe: "excluded" }],
  ["Shared kitchen and bathroom, without any furniture", { kitchen: "stated", bathroom: "excluded", bed: "excluded", desk: "excluded", wardrobe: "excluded" }],
  ["With/without aircond. Not provided: desk", { aircond: "stated", desk: "excluded" }],
  ["", {}],
];

describe("getMentions", () => {
  it.each(cases)("reads %j", (text, expected) => {
    const mentions = getMentions(text);
    const found = ITEMS.filter((item) => mentions[item].state !== "not mentioned").map((item) => [item, mentions[item].state]);
    expect(Object.fromEntries(found)).toEqual(expected);
  });

  it("keeps the matching words", () => {
    expect(getMentions("Bilik tanpa tingkap").window).toEqual({ state: "excluded", phrase: "tanpa tingkap", says: "no window" });
    expect(getMentions("没有窗").window).toMatchObject({ phrase: "没有窗" });
    expect(getMentions("Queen bed, fan only")).toMatchObject({
      bed: { phrase: "Queen bed" },
      aircond: { phrase: "fan only", says: "fan only" },
    });
    expect(getMentions(ads.englishMaster).utilities).toMatchObject({ state: "excluded", phrase: "Utilities not included" });
  });
});

describe("questions about the room", () => {
  const known: Details = {
    rent: 650,
    area: "Bangsar",
    roomType: "single",
    utilities: "yes",
    security: { value: 2, unit: "months" },
    advance: { value: 1, unit: "months" },
    utilityDeposit: { value: 0, unit: "months" },
    tenancyMonths: 12,
    claimedWalkMin: null,
  };
  const extra = (text: string) => getQuestions(known, getMentions(text)).slice(4);

  it("adds at most three", () => {
    expect(extra("")).toEqual([
      "Does the room have a window?",
      "Is there a fan or aircond?",
      "Is there a bed, desk or wardrobe?",
    ]);
  });

  it("asks only about what the ad leaves out", () => {
    expect(extra("No window, fan only, bed and wardrobe")).toEqual(["Is there a desk?"]);
    expect(extra("Window, aircond, unfurnished")).toEqual([]);
  });

  it("never repeats a question", () => {
    const all = getQuestions({ ...known, utilities: "unknown", tenancyMonths: null }, getMentions(""));
    expect(new Set(all).size).toBe(all.length);
  });
});
