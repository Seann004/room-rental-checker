import { expect, test, type Page } from "@playwright/test";

const SCAM =
  "Master room in Bangsar RM700/month. I am the owner, currently working in London. My cousin will post you the keys once the deposit is received. Refundable RM500 to confirm your slot.";
const HONEST = "Single room in Bangsar RM850/month, utilities included. Deposit 2+1+0.5. Minimum 1 year. Viewing welcome any evening.";

// The limit is 10 checks a minute per caller, so each test is its own caller.
test.beforeEach(({ context }, { testId }) => context.setExtraHTTPHeaders({ "x-vercel-forwarded-for": testId }));

async function check(page: Page, ad: string) {
  await page.goto("/");
  await page.getByLabel("Ad text").fill(ad);
  await page.getByRole("button", { name: "Check this ad" }).click();
}

test("a scam ad gets warnings that quote it, and they survive a reload", async ({ page }) => {
  await check(page, SCAM);
  const title = page.getByRole("heading", { name: "Don't pay yet: 3 warning signs" });
  await expect(title).toBeVisible();
  await expect(page.getByText("working in London")).toBeVisible();
  await page.reload();
  await expect(title).toBeVisible();
});

test("an honest ad still needs all four checks", async ({ page }) => {
  await check(page, HONEST);
  await expect(page.getByText("No warning signs found in the text.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Don't pay yet: 4 checks left" })).toBeVisible();
  for (const box of await page.getByRole("checkbox").all()) await box.check({ force: true });
  await expect(page.getByRole("heading", { name: "All your checks are done" })).toBeVisible();
});

test("an empty ad is refused", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Check this ad" }).click();
  await expect(page.getByText("Paste the ad or upload a screenshot first.")).toBeVisible();
});

const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test("Back goes to the previous screen and never leaves the app", async ({ page }) => {
  await check(page, SCAM);
  await expect(title(page, "Don't pay yet: 3 warning signs")).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(title(page, "Room details")).toBeVisible();
  await page.goBack();
  await expect(title(page, "Don't pay yet: 3 warning signs")).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Ad text")).toHaveValue(SCAM);
  await page.getByRole("button", { name: "Check this ad" }).click();

  // Checking the same ad again keeps one room.
  await page.getByRole("button", { name: "Compare with another room" }).click();
  await expect(page.getByLabel("Ad text")).toHaveValue("");
  await page.getByLabel("Ad text").fill(HONEST);
  await page.getByRole("button", { name: "Check this ad" }).click();
  await expect(title(page, "Room A or room B?")).toBeVisible();
  await expect(page.getByText("Don't pay yet: 3")).toBeVisible();
  await page.getByRole("button", { name: "See room A" }).click();
  await expect(title(page, "Don't pay yet: 3 warning signs")).toBeVisible();
  await page.goBack();
  await expect(title(page, "Room A or room B?")).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Ad text")).toHaveValue(HONEST);
});

test("Cancel leaves an edited room as it was", async ({ page }) => {
  await check(page, HONEST);
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Monthly rent (RM)").fill("999");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("RM 850 a month in Bangsar")).toBeVisible();
});

test("a room added in one tab shows in the other", async ({ page, context }) => {
  await check(page, HONEST);
  await expect(title(page, "Don't pay yet: 4 checks left")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "Compare with another room" }).click();
  await other.getByLabel("Ad text").fill(SCAM);
  await other.getByRole("button", { name: "Check this ad" }).click();
  await expect(title(other, "Room A or room B?")).toBeVisible();
  await page.getByRole("button", { name: "Back to comparison" }).first().click();
  await expect(title(page, "Room A or room B?")).toBeVisible();
});

test("a shared ad says when it will replace a room", async ({ page }) => {
  await check(page, HONEST);
  await expect(title(page, "Don't pay yet: 4 checks left")).toBeVisible();
  await page.evaluate(() => {
    const [name] = Object.keys(localStorage).filter((key) => key.startsWith("room-checker:rooms"));
    const [room] = JSON.parse(localStorage.getItem(name)!);
    localStorage.setItem(name, JSON.stringify([1, 2, 3, 4, 5].map((n) => ({ ...room, key: `room-${n}` }))));
  });
  await page.goto("/?text=Another+room");
  await expect(page.getByText("This replaces Room E and its photos")).toBeVisible();
});

// overflow-x is clipped, so the page width alone would hide a problem.
const overflowing = () =>
  [...document.querySelectorAll<HTMLElement>("main *:not(.sr-only, .sr-only *, svg *)")]
    .filter((node) => {
      const { right, left, width } = node.getBoundingClientRect();
      return width > 0 && !node.closest(".overflow-x-auto") && (right > innerWidth + 1 || left < -1);
    })
    .map((node) => `${node.tagName} ${node.textContent?.slice(0, 40)}`);

for (const [width, size] of [[280, 100], [390, 100], [390, 200], [768, 100], [1280, 100]]) {
  test(`nothing runs off a ${width}px screen at ${size}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript((percent) => {
      document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${percent}%`));
    }, size);
    await page.goto("/");
    expect(await page.evaluate(overflowing)).toEqual([]);
    await check(page, SCAM);
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Area", { exact: true }).fill("x".repeat(100));
    await page.getByRole("button", { name: "Deposits and tenancy" }).click();
    await page.getByLabel("Security deposit", { exact: true }).fill("1");
    expect(await page.evaluate(overflowing)).toEqual([]);
    await page.getByRole("button", { name: "Show result" }).click();
    await expect(page.getByText("What you will pay")).toBeVisible();
    expect(await page.evaluate(overflowing)).toEqual([]);
    await page.getByRole("button", { name: "Compare with another room" }).click();
    await page.getByLabel("Ad text").fill(HONEST);
    await page.getByRole("button", { name: "Check this ad" }).click();
    await expect(page.getByRole("heading", { name: "Room A or room B?" })).toBeVisible();
    expect(await page.evaluate(overflowing)).toEqual([]);
  });
}
