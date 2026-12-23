import { describe, expect, it } from "vitest";
import { parseAd, removePhones } from "@/lib/parse";
import { ads } from "./ads";

const m = (value: number) => ({ value, unit: "months" });
const rm = (value: number) => ({ value, unit: "rm" });

describe("parseAd", () => {
  it("reads an English single room", () => {
    expect(parseAd(ads.englishSingle)).toEqual({
      rent: 850,
      area: "Bangsar",
      roomType: "single",
      utilities: "yes",
      security: m(2),
      advance: m(1),
      utilityDeposit: m(0.5),
      tenancyMonths: 12,
      claimedWalkMin: null,
    });
  });

  it("reads an English master room with phone numbers", () => {
    expect(parseAd(ads.englishMaster)).toMatchObject({
      rent: 1000,
      area: "Shah Alam",
      roomType: "master",
      utilities: "no",
      security: m(2),
      advance: m(1),
      utilityDeposit: rm(300),
    });
  });

  it("reads a Malay single room", () => {
    expect(parseAd(ads.malaySingle)).toMatchObject({
      rent: 550,
      area: "Kajang",
      roomType: "single",
      utilities: "yes",
      security: m(1),
      advance: m(1),
      utilityDeposit: null,
      tenancyMonths: 6,
    });
  });

  it("reads a Malay master room", () => {
    expect(parseAd(ads.malayMaster)).toMatchObject({
      rent: 900,
      area: "Puchong",
      roomType: "master",
      utilities: "no",
      security: null,
    });
  });

  it("reads a Chinese single room", () => {
    expect(parseAd(ads.chineseSingle)).toMatchObject({
      rent: 650,
      area: "Bangsar",
      roomType: "single",
      utilities: "yes",
      security: m(2),
      advance: m(1),
      claimedWalkMin: 8,
    });
  });

  it("reads a Chinese master room", () => {
    expect(parseAd(ads.chineseMaster)).toMatchObject({
      rent: 1100,
      area: "Petaling Jaya",
      roomType: "master",
      utilities: "no",
    });
  });

  it("reads a mixed language ad", () => {
    expect(parseAd(ads.mixedMedium)).toMatchObject({
      rent: 700,
      area: "Cheras",
      roomType: "medium",
      claimedWalkMin: 5,
      utilityDeposit: m(0.5),
    });
  });

  it("leaves rent blank when it is missing or conflicting", () => {
    expect(parseAd(ads.noRent)).toMatchObject({ rent: null, security: rm(500) });
    expect(parseAd(ads.twoRents)).toMatchObject({ rent: null, roomType: "unknown" });
    expect(parseAd("RM600-700/month").rent).toBeNull();
    expect(parseAd("RM800 - RM900 single room Cheras").rent).toBeNull();
  });

  it.each([
    ["Rent RM650 deposit RM1300", 650],
    ["RM650 deposit 2+1", 650],
    ["RM650 utilities included", 650],
    ["Utilities RM100/month, room RM650", 650],
    ["Total move in RM2275. Sewa 650", 650],
    ["Booking RM200. RM 1,200 nett", 1200],
    ["47500 Subang, 650/mth", 650],
    ["押金1300，650/月", 650],
    ["RM100 only", null],
    ["Rent rm1.1k", 1100],
    ["rm 350 (before rm 450)", 350],
    ["Rent RM 1,200.50 per month", 1200.5],
    ["Studio rent rm2.5k", 2500],
  ])("finds the rent in %s", (text, rent) => {
    expect(parseAd(text).rent).toBe(rent);
  });

  it.each([
    ["Room near KLCC, Bangsar and Mid Valley", null],
    ["Room in Cheras, near LRT Bangsar", "Cheras"],
    ["Section 17, Petaling Jaya", "Section 17, Petaling Jaya"],
    ["Seksyen 17 Shah Alam", "Shah Alam"],
    ["Bangsar, Kuala Lumpur", "Bangsar"],
    ["Bangsar South", "Bangsar South"],
    ["Best room in Klang Valley", null],
    ["Jalan Klang Lama", null],
  ])("finds the area in %s", (text, area) => {
    expect(parseAd(text).area).toBe(area);
  });

  it.each([
    ["Utilities RM100, wifi included", "unknown"],
    ["Utilities included, parking not included", "yes"],
    ["Including wifi, water and electricity", "yes"],
    ["Rent exclude water, electricity", "no"],
    ["x termasuk bil", "no"],
    ["水电另算", "no"],
    ["电费自付", "no"],
    ["incl. water", "yes"],
  ])("reads utilities in %s", (text, utilities) => {
    expect(parseAd(text).utilities).toBe(utilities);
  });

  it.each([
    ["1 month deposit + 1 month rental", 1, 1],
    ["Deposit 2 month + 1 month", 2, 1],
    ["2 months security", 2, undefined],
    ["Deposit 1+1.", 1, 1],
    ["Deposit 2+1+0.5. Near LRT", 2, 1],
    ["RM500, deposit sebulan", 1, undefined],
    ["2+1 utilities deposit, 2+1 deposit", 2, 1],
    ["24h security RM650", undefined, undefined],
    ["6 months + 1 month free", undefined, undefined],
  ])("reads the deposit in %s", (text, security, advance) => {
    const details = parseAd(text);
    expect(details.security?.value).toBe(security);
    expect(details.advance?.value).toBe(advance);
  });

  it.each(["012.345.6789", "(012) 345 6789", "+60 (12) 345-6789"])("removes %s", (phone) => {
    expect(removePhones(`Call ${phone} now`)).not.toMatch(/\d/);
  });

  it("does not read a room count as a deposit", () => {
    expect(parseAd("3+1 bedrooms, deposit to be discussed").security).toBeNull();
  });

  it("removes phone numbers but keeps rent", () => {
    const text = removePhones("RM650 call 012-345 6789, +60 12 345 6789 or 03-7000 1234");
    expect(text).toContain("RM650");
    expect(text).not.toMatch(/6789|1234/);
  });
});
