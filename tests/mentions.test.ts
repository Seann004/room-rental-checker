import { describe, expect, it } from "vitest";
import { isMentioned, type Item } from "@/lib/mentions";
import { normalise } from "@/lib/parse";
import { getQuestions } from "@/lib/questions";
import type { Details } from "@/lib/types";

const ITEMS: Item[] = ["bed", "desk", "wardrobe", "fan", "aircond", "window"];

it.each<[string, Item[]]>([
  ["Room with queen bed, study table, wardrobe and ceiling fan", ["bed", "desk", "wardrobe", "fan"]],
  ["Aircond room with private bathroom, big window, can cook", ["aircond", "window"]],
  ["No aircond. Has a fan", ["aircond", "fan"]],
  ["Fan only", ["fan"]],
  ["Non-aircond room, no window", ["aircond", "window"]],
  ["Windowless room, unfurnished", ["window", "bed", "desk", "wardrobe"]],
  ["Fully furnished, aircond", ["bed", "desk", "wardrobe", "aircond"]],
  ["Bilik perabot lengkap", ["bed", "desk", "wardrobe"]],
  ["家私齐全", ["bed", "desk", "wardrobe"]],
  ["Semi furnished room", []],
  ["Partially furnished room", []],
  ["Furnished but no wardrobe", ["bed", "desk", "wardrobe"]],
  ["No bed, desk or wardrobe", ["bed", "desk", "wardrobe"]],
  ["No window, aircond provided", ["window", "aircond"]],
  ["No window and aircond provided", ["window", "aircond"]],
  ["No window or aircond", ["window", "aircond"]],
  ["Aircond and fan not provided", ["aircond", "fan"]],
  ["Bed, fan, aircond: no", ["bed", "fan", "aircond"]],
  ["No aircond charge", ["aircond"]],
  ["Shared bathroom, no cooking", []],
  ["No sharing bathroom, own toilet", []],
  ["Smoking: no\nWindow and fan", ["window", "fan"]],
  ["3 bed 2 bath condo, bedroom near dining table. No bed bugs. Exhaust fan", []],
  ["Maybank a/c no 123, utility deposit RM300", []],
  ["Electricity by sub meter", []],
  ["Bilik ada katil, almari, meja dan kipas", ["bed", "wardrobe", "desk", "fan"]],
  ["Bilik tanpa tingkap, kipas sahaja", ["window", "fan"]],
  ["Tiada katil atau almari. Penghawa dingin ada", ["bed", "wardrobe", "aircond"]],
  ["Kipas tiada tingkap", ["fan", "window"]],
  ["Bilik air kongsi, tak boleh masak", []],
  ["Bilik air sendiri, boleh masak, tak termasuk bil", []],
  ["没有窗，有空调和风扇", ["window", "aircond", "fan"]],
  ["有风扇没有窗", ["fan", "window"]],
  ["无窗、无空调，有床、书桌、衣柜", ["window", "aircond", "bed", "desk", "wardrobe"]],
  ["独立卫生间，可煮，包水电", []],
  ["共用浴室，不可煮，只有风扇，没有家具", ["fan", "bed", "desk", "wardrobe"]],
  ["Shared kitchen and bathroom, without any furniture", ["bed", "desk", "wardrobe"]],
  ["With/without aircond. Not provided: desk", ["aircond", "desk"]],
  ["", []],
])("sees what %j mentions", (text, items) => {
  expect(ITEMS.filter((item) => isMentioned(item, normalise(text))).sort()).toEqual([...items].sort());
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
  const extra = (text: string) => getQuestions(known, text).slice(4);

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
    const all = getQuestions({ ...known, utilities: "unknown", tenancyMonths: null }, "");
    expect(new Set(all).size).toBe(all.length);
  });
});
