import { describe, expect, it } from "vitest";
import { getCosts } from "@/lib/costs";
import { getMoveIn } from "@/lib/compare";
import { offersZeroDeposit, parseAd, refine } from "@/lib/parse";
import { getMissing, getQuestions } from "@/lib/questions";
import { findWarnings } from "@/lib/warnings";

// Wording patterns seen in real listings, with names and places changed.
const ids = (text: string) => findWarnings(text, parseAd(text), { kind: "none" }).map(({ id }) => id);

describe("money to hold a room", () => {
  it.each([
    "Many tenants are viewing, to reserve the unit kindly make the refundable RM300 payment to my account",
    "Pay RM200 to secure the room",
    "Refundable booking RM100",
    "Small reservation fee applies",
    "Bayar RM200 untuk tempah bilik",
    "付RM200可以留房",
  ])("flags %s", (text) => expect(ids(text)).toEqual(["reserve"]));

  it.each([
    "Book your appointment with us now",
    "WhatsApp to book a viewing. Deposit 2+1",
    "After viewing, pay RM200 to secure the room",
    "View first, then pay to reserve",
    "No payment needed to reserve",
    "Security deposit 2 months",
    "Parking can be reserved. Deposit 1+1",
  ])("stays quiet for %s", (text) => expect(ids(text)).toEqual([]));
});

describe("electricity that is not really included", () => {
  it.each([
    ["Electricity billed separately (sub-meter)", "no"],
    ["Utilities included. Room electricity by sub-meter", "no"],
    ["Water bill - INCLUDED\nELECTRICITY BILL\nSub-Meter System", "no"],
    ["All utilities included, aircond RM0.60/unit", "no"],
    ["Utilities included. Aircond bill charge per meter", "no"],
    ["Utilities Included (Common Area)", "unknown"],
    ["Common Area Utilities Covered", "unknown"],
    ["Utilities included, no sub-meter", "yes"],
    ["Water and electricity included", "yes"],
  ])("reads %s as %s", (text, utilities) => expect(parseAd(text).utilities).toBe(utilities));

  it("corrects an AI reading that says yes", () => {
    const said = { ...parseAd(""), utilities: "yes" as const };
    expect(refine(said, "Utilities Included (Common Area)").utilities).toBe("unknown");
    expect(refine(said, "Electricity by sub-meter").utilities).toBe("no");
    expect(refine(said, "Utilities included").utilities).toBe("yes");
  });
});

describe("zero deposit", () => {
  it.each(["ZERO DEPOSIT available", "ZER0 Deposit Package", "0Zero Deposit", "0 DEPOSIT", "Zero-Deposit", "Free Deposit", "Tanpa Deposit", "零押金"])(
    "sees %s",
    (text) => expect(offersZeroDeposit(text)).toBe(true),
  );
  it.each(["RM 1,000 deposit", "RM500 deposit", "Low deposit", "Deposit 2+1"])("ignores %s", (text) =>
    expect(offersZeroDeposit(text)).toBe(false),
  );

  it("asks about the rent instead of the deposit", () => {
    const details = parseAd("Room RM750/month");
    expect(getMissing(details, true).map(({ label }) => label)).not.toContain("security deposit");
    expect(getQuestions(details, undefined, true).join()).toContain("With zero deposit");
  });
});

describe("a copied listing page", () => {
  const page =
    "Single room\nRM 650.00\n/ month\nRM 1,450.00 Deposit\nRental Deposit :\nRM 1,300.00\nAccess Card Deposit :\nRM 150.00\nMin. 6 Months Contract";

  it("reads the rent and adds the card deposit to the move-in cash", () => {
    const details = parseAd(page);
    expect(details).toMatchObject({
      rent: 650,
      security: { value: 1300, unit: "rm" },
      otherDeposit: { value: 150, unit: "rm" },
    });
    expect(getCosts(details)).toMatchObject({ otherDeposit: 150, moveIn: 1450 });
    expect(getMoveIn(details)).toEqual({ total: 1450, partial: true, deposits: 1450 });
  });

  it("does not read a card deposit as the security deposit", () => {
    expect(parseAd("Access card deposit RM50")).toMatchObject({ security: null, otherDeposit: { value: 50 } });
    expect(parseAd("Deposit 2+1, RM100 key deposit")).toMatchObject({ security: { value: 2 }, otherDeposit: { value: 100 } });
  });
});
