import { describe, expect, it } from "vitest";
import { getQuestions } from "@/lib/questions";
import { buildMessage, detectLanguage, findPhone, showPhone, translate, waLink } from "@/lib/whatsapp";

describe("findPhone", () => {
  it.each([
    ["Call 012-345 6789", "60123456789"],
    ["WhatsApp +60 12-345 6789 now", "60123456789"],
    ["(012) 345 6789", "60123456789"],
    ["6012-3456789", "60123456789"],
    ["+6011-2345 6789", "601123456789"],
    ["Ｗ: ０１２３４５６７８９", "60123456789"],
  ])("reads %s", (text, phone) => {
    expect(findPhone(text)).toBe(phone);
  });

  it("skips landlines and takes the first mobile", () => {
    expect(findPhone("Office 03-1234 5678")).toBeNull();
    expect(findPhone("Office 03-1234 5678, Ali 019-876 5432, Siti 012-345 6789")).toBe("60198765432");
    expect(findPhone("RM 650, deposit 2+1")).toBeNull();
  });

  it("shows the number the local way", () => {
    expect(showPhone("60123456789")).toBe("012-345 6789");
    expect(showPhone("601123456789")).toBe("011-2345 6789");
  });
});

describe("detectLanguage", () => {
  it("tells the three apart", () => {
    expect(detectLanguage("Master room for rent near LRT, RM 900 a month with utilities")).toBe("en");
    expect(detectLanguage("Bilik sewa untuk perempuan sahaja, RM 600 sebulan termasuk bil")).toBe("ms");
    expect(detectLanguage("梳邦再也房间出租，月租RM 650，包水电WiFi")).toBe("zh");
  });

  it("needs more than a stray Chinese word", () => {
    expect(detectLanguage("Single room in Cheras, 近 LRT, RM 550 a month for one person only")).toBe("en");
  });
});

describe("buildMessage", () => {
  it("greets and numbers the questions", () => {
    expect(buildMessage(["How long is the tenancy?", "Is there a fan or aircond?"], "ms")).toBe(
      "Hai, saya nampak iklan bilik anda.\n1. Tempoh sewa berapa lama?\n2. Ada kipas atau aircond?",
    );
  });

  it("translates every question the checker asks", () => {
    const questions = getQuestions({
      rent: null,
      area: null,
      roomType: "unknown",
      utilities: "unknown",
      security: null,
      advance: null,
      utilityDeposit: null,
      tenancyMonths: null,
      claimedWalkMin: null,
    });
    for (const lang of ["ms", "zh"] as const) {
      for (const question of questions) expect(translate(question, lang)).not.toBe(question);
    }
  });

  it("translates any furniture list", () => {
    expect(translate("Is there a bed, desk or wardrobe?", "ms")).toBe("Ada katil, meja atau almari?");
    expect(translate("Is there a desk?", "zh")).toBe("有书桌吗？");
    expect(translate("Is there a bed or wardrobe?", "zh")).toBe("有床或衣柜吗？");
  });

  it("keeps unknown questions in English", () => {
    expect(buildMessage(["Is parking free?"], "zh")).toBe("你好，我看到你的房间广告。\n1. Is parking free?");
  });
});

describe("waLink", () => {
  it("encodes the text", () => {
    expect(waLink("60123456789", "Hi & bye?\n1. 押金")).toBe(
      "https://wa.me/60123456789?text=Hi%20%26%20bye%3F%0A1.%20%E6%8A%BC%E9%87%91",
    );
  });

  it("lets the user pick a contact without a number", () => {
    expect(waLink(null, "Hi")).toBe("https://wa.me/?text=Hi");
  });
});
