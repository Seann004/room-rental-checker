import { expect, test, type Page } from "@playwright/test";

const SCAM =
  "Master room in Bangsar RM700/month. I am the owner, currently working in London. My cousin will post you the keys once the deposit is received. Refundable RM500 to confirm your slot.";
const HONEST = "Single room in Bangsar RM850/month, utilities included. Deposit 2+1+0.5. Minimum 1 year. Viewing welcome any evening.";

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
