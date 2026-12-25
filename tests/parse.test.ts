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
    ["Master room Cheras 1.1k, deposit 2+1", 1100],
    ["Rent 1k, near MRT", 1000],
    ["1k/month", 1000],
    ["Room 350 je sebulan", 350],
    ["1000令吉/月", 1000],
    ["Access card RM200, room RM650", 650],
    ["Access card provided, RM650", 650],
    ["1.1k-1.3k", null],
    ["Deposit 1.1k", null],
    ["1.2k sqft condo", null],
    ["Mall 1.5km away", null],
    ["4K TV in the hall", null],
    ["Gym 1k steps away", null],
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
    ["Bilik di Ara Damansara, PJ", "Ara Damansara"],
    ["Condo in Mont'Kiara, KL", "Mont Kiara"],
    ["Mont Kiara", "Mont Kiara"],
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
    ["RM500 sebulan. Deposit sebulan, pendahuluan sebulan", 1, 1],
    ["押金两个月，上期一个月", 2, 1],
    ["押金两个月上期一个月", 2, 1],
    ["上期一个月押金两个月", 2, 1],
    ["Deposit 2 months advance 1 month", 2, 1],
    ["2 months deposit 1 month advance", 2, 1],
    ["dep 1.5 mth", 1.5, undefined],
    ["RM500 sebulan pendahuluan", undefined, undefined],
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

  it.each([
    ["Kontrak setahun", 12],
    ["Minimum setahun", 12],
    ["Servis aircond setahun sekali", null],
    ["Kontrak setengah tahun", 6],
  ])("reads the tenancy in %s", (text, tenancyMonths) => expect(parseAd(text).tenancyMonths).toBe(tenancyMonths));

  it("reads a card price as a card deposit", () => {
    expect(parseAd("Kad akses RM100, deposit RM500")).toMatchObject({ otherDeposit: rm(100), security: rm(500) });
    expect(parseAd("Lost access card RM100").otherDeposit).toBeUndefined();
    expect(parseAd("Card access, RM650")).not.toHaveProperty("otherDeposit");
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

describe("wording found by edge case tests", () => {
  const months = (value: number) => ({ value, unit: "months" });

  it("reads three deposits written in a row", () => {
    const parts = { security: months(2), advance: months(1), utilityDeposit: months(0.5) };
    expect(parseAd("2 months deposit 1 month advance 0.5 month utility deposit, rent RM800")).toMatchObject({ rent: 800, ...parts });
    expect(parseAd("押金2个月 上期1个月")).toMatchObject({ security: months(2), advance: months(1) });
    expect(parseAd("deposit 2 months advance 1 month")).toMatchObject({ security: months(2), advance: months(1) });
  });

  it.each([
    ["Deposit 2+1 RM850/month", 850],
    ["wifi RM850/month", 850],
    ["RM 1 200/month", 1200],
    ["Parking RM250/month", null],
  ])("reads the rent in %s", (text, rent) => expect(parseAd(text).rent).toBe(rent));

  it("reads who pays for utilities", () => {
    expect(parseAd("All utilities included except aircond").utilities).toBe("no");
    expect(parseAd("Rent inclusive of utilities").utilities).toBe("yes");
    expect(parseAd("Not inclusive of utilities").utilities).toBe("no");
  });

  it.each(["012–3456789", "012 3456 789", "088-234567", "+60 12–345 6789"])("removes the phone number %s", (phone) => {
    expect(removePhones(`Call ${phone} now`)).not.toMatch(/\d{3}/);
  });
});
