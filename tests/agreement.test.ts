import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/agreement/route";
import { checkAgreement, checkFlags } from "@/lib/agreement";
import { resetLimits } from "@/lib/limit";

const fetchMock = vi.fn();

beforeEach(() => {
  resetLimits();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GEMINI_MODEL", "");
  vi.stubEnv("GEMINI_DAILY_LIMIT", "");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const pdf = (size = 16) => {
  const bytes = new Uint8Array(size);
  bytes.set([0x25, 0x50, 0x44, 0x46]);
  return new File([bytes], "agreement.pdf", { type: "application/pdf" });
};

async function send(file?: File, headers?: Record<string, string>) {
  const form = new FormData();
  if (file) form.set("file", file);
  const response = await POST(new Request("http://localhost/api/agreement", { method: "POST", body: form, headers }));
  const body = await response.json();
  return { status: response.status, code: body.error?.code, body };
}

const geminiReply = (data: unknown) =>
  Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] });

const flag = (level: string, title: string) => ({ level, title, quote: "The deposit is forfeited.", why: "You lose it." });

describe("checkAgreement", () => {
  it("drops bad numbers and unknown options", () => {
    const { facts, flags, stampDuty } = checkAgreement({
      rent: -900,
      security: 1800.456,
      utilityDeposit: "450",
      advance: Infinity,
      tenancyMonths: 12.5,
      startDate: "2026-02-30",
      noticeDays: 30,
      refundDays: 9999,
      repairs: "landlady",
      earlyExit: "   ",
      autoRenewal: true,
      rentIncrease: "no",
      utilities: "yes",
    });
    expect(facts).toMatchObject({
      rent: null,
      security: 1800.46,
      utilityDeposit: null,
      advance: null,
      tenancyMonths: null,
      startDate: null,
      noticeDays: 30,
      refundDays: null,
      repairs: "unclear",
      earlyExit: null,
      autoRenewal: "unclear",
      rentIncrease: "no",
      entryNotice: null,
      utilities: "yes",
    });
    expect(flags.map((item) => item.title)).toEqual(["No deposit refund timeline"]);
    expect(stampDuty).toBeNull();
  });

  it("keeps a valid date and works out stamp duty", () => {
    const { facts, stampDuty } = checkAgreement({ rent: 900, tenancyMonths: 12, startDate: "2027-01-01" });
    expect(facts.startDate).toBe("2027-01-01");
    expect(stampDuty).toBe(44);
  });

  it("cleans, sorts and caps flags", () => {
    const flags = checkFlags([
      flag("green", "Refund within 14 days"),
      null,
      "red",
      { level: "purple", title: "Odd", quote: "x", why: "y" },
      { level: "red", title: "  ", quote: "x", why: "y" },
      { level: "red", title: "No quote", quote: "", why: "y" },
      flag("red", "Deposit forfeited on early exit"),
      flag("red", "deposit forfeited on early exit"),
      {
        level: "amber",
        title: "one two three four five six seven eight nine ten",
        quote: Array(30).fill("word").join(" "),
        why: 5,
      },
    ]);
    expect(flags.map((item) => item.level)).toEqual(["red", "amber", "green"]);
    expect(flags[1].title).toBe("one two three four five six seven eight");
    expect(flags[1].quote.split(" ")).toHaveLength(25);
    expect(flags[1].quote.endsWith("...")).toBe(true);
    expect(flags[1].why).toBe("");
    expect(checkFlags(Array.from({ length: 20 }, (_, index) => flag("amber", `Flag ${index}`)))).toHaveLength(12);
    expect(checkFlags("red")).toEqual([]);
  });

  it("adds flags from the facts when the model missed them", () => {
    const titles = (data: Record<string, unknown>) => checkAgreement(data).flags.map((item) => item.title);
    expect(titles({ refundDays: 60, repairs: "tenant", rentIncrease: "yes" })).toEqual([
      "Slow deposit refund",
      "You pay for repairs",
      "Rent can go up",
    ]);
    expect(titles({ refundDays: 14, repairs: "landlord" })).toEqual([]);
    expect(titles({ refundDays: null })).toEqual(["No deposit refund timeline"]);
    const covered = { ...flag("red", "Deposit refund after 90 days"), ask: "" };
    expect(titles({ refundDays: 90, flags: [covered] })).toEqual(["Deposit refund after 90 days"]);
  });

  it("keeps the ask only on red and amber flags", () => {
    const flags = checkFlags([
      { ...flag("amber", "Fee"), ask: "Remove the fee" },
      { ...flag("green", "Fair notice"), ask: "Nothing" },
    ]);
    expect(flags.map((item) => item.ask)).toEqual(["Remove the fee", ""]);
  });
});

describe("POST /api/agreement", () => {
  it("rejects bad files", async () => {
    expect(await send()).toMatchObject({ status: 400, code: "bad_file" });
    expect(await send(new File(["hello"], "a.pdf"))).toMatchObject({ status: 400, code: "bad_file" });
    expect(await send(new File([], "a.pdf"))).toMatchObject({ status: 400, code: "bad_file" });
    expect(await send(pdf(4 * 1024 * 1024 + 1))).toMatchObject({ status: 400, code: "bad_file" });
    expect(await send(pdf(), { "content-length": String(20 * 1024 * 1024) })).toMatchObject({
      status: 400,
      code: "bad_file",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("needs a key", async () => {
    expect(await send(pdf())).toMatchObject({ status: 422, code: "no_key" });
  });

  it("limits checks per minute", async () => {
    for (let i = 0; i < 5; i++) await send(pdf());
    expect(await send(pdf())).toMatchObject({ status: 429, code: "busy" });
  });

  it("stops at the daily limit and does not count bad files", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    vi.stubEnv("GEMINI_DAILY_LIMIT", "1");
    fetchMock.mockResolvedValue(geminiReply({ rent: 900 }));
    expect(await send(new File(["hello"], "a.pdf"))).toMatchObject({ status: 400 });
    expect(await send(pdf())).toMatchObject({ status: 200 });
    expect(await send(pdf())).toMatchObject({ status: 429, code: "daily_limit" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports Gemini failures", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockResolvedValueOnce(new Response("", { status: 500 }));
    expect(await send(pdf())).toMatchObject({ status: 502, code: "unreadable" });
    fetchMock.mockResolvedValueOnce(Response.json({ candidates: [] }));
    expect(await send(pdf())).toMatchObject({ status: 502, code: "unreadable" });
    fetchMock.mockResolvedValueOnce(geminiReply([1, 2]));
    expect(await send(pdf())).toMatchObject({ status: 502, code: "unreadable" });
  });

  it("returns checked facts and flags", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    fetchMock.mockResolvedValue(
      geminiReply({
        rent: 900,
        security: 1800,
        utilityDeposit: 450,
        advance: 900,
        tenancyMonths: 12,
        refundDays: 60,
        repairs: "tenant",
        autoRenewal: "no",
        flags: [flag("red", "Deposit forfeited on early exit"), flag("green", "Written inventory")],
      }),
    );
    const { status, body } = await send(pdf());
    expect(status).toBe(200);
    expect(body).toMatchObject({
      facts: { rent: 900, security: 1800, refundDays: 60, repairs: "tenant", autoRenewal: "no", utilities: "unclear" },
      stampDuty: 44,
    });
    expect(body.flags.map((item: { title: string }) => item.title)).toEqual([
      "Deposit forfeited on early exit",
      "Slow deposit refund",
      "You pay for repairs",
      "Written inventory",
    ]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("gemini-");
    expect(init.headers["x-goog-api-key"]).toBe("test");
    const sent = JSON.parse(init.body);
    expect(sent.contents[0].parts[1].inline_data.mime_type).toBe("application/pdf");
  });
});
