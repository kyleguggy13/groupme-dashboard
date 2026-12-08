import { expect, test } from "@playwright/test";

test("home recap is usable without horizontal overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Hey, Alex/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel("Recap period").filter({ visible: true })).toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

test("the selected period follows you across tabs", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Recap period").filter({ visible: true }).selectOption("2025");
  await expect(page).toHaveURL(/period=2025/);
  await expect(page.locator(".hero-title")).toContainText("2025 in");

  await page.getByRole("navigation", { name: "Primary navigation" }).filter({ visible: true }).getByRole("link", { name: "Rankings" }).click();
  await expect(page).toHaveURL(/\/rankings\?period=2025/);
  await expect(page.locator(".page-header .eyebrow")).toHaveText("2025");
  await expect(page.locator(".ranking-row").first()).toBeVisible();
});

test("custom dates open in a sheet and reject a reversed range", async ({ page }) => {
  await page.goto("/timeline");
  await page.getByLabel("Recap period").filter({ visible: true }).selectOption("custom");
  const sheet = page.getByRole("dialog", { name: "Custom dates" });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("From").fill("2025-06-30");
  await sheet.getByLabel("To").fill("2025-03-01");
  await expect(sheet.getByRole("alert")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Show this range" })).toBeDisabled();
  await sheet.getByLabel("From").fill("2025-03-01");
  await sheet.getByLabel("To").fill("2025-06-30");
  await sheet.getByRole("button", { name: "Show this range" }).click();
  await expect(page).toHaveURL(/period=custom&from=2025-03-01&to=2025-06-30/);
  await expect(page.locator(".page-header + .section .eyebrow")).toHaveText("Mar 1 – Jun 30, 2025");
});

test("admin import explains the privacy boundary", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByText("Private by design.")).toBeVisible();
  await expect(page.getByText(/Message text and attachment files are discarded/)).toBeVisible();
});

test("the recap plays as a story and can be browsed as a grid", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Primary navigation" }).filter({ visible: true }).getByRole("link", { name: "Recap" }).click();
  await expect(page).toHaveURL(/\/recap/);
  await expect(page.getByRole("heading", { level: 1, name: "2026 Recap" })).toBeVisible();

  await page.getByRole("button", { name: "Pause the story" }).click();
  const status = page.locator(".recap-story [aria-live]");
  await expect(status).toContainText("Slide 1 of 16");
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(status).toContainText("Slide 2 of 16");
  await page.keyboard.press("ArrowRight");
  await expect(status).toContainText("Slide 3 of 16");
  await page.getByRole("button", { name: "Previous slide" }).click();
  await expect(status).toContainText("Slide 2 of 16");

  await page.getByRole("button", { name: "See all" }).click();
  await expect(page.locator(".recap-tile")).toHaveCount(16);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

test("people are reached from Rankings and /people redirects there", async ({ page }) => {
  await page.goto("/people?period=2025");
  await expect(page).toHaveURL(/\/rankings\?period=2025/);
  await page.locator(".ranking-row").first().click();
  await expect(page).toHaveURL(/\/people\/[^/?]+\?period=2025/);
  const nav = page.getByRole("navigation", { name: "Primary navigation" }).filter({ visible: true });
  await expect(nav.getByRole("link", { name: "Rankings" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".back-link")).toHaveText("Rankings");
});

test("the owner approves a member's GroupMe link", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Link your GroupMe" })).toBeVisible();
  const requests = page.locator("#groupme-requests");
  await expect(requests.getByText("Sam Rivera")).toBeVisible();
  await requests.getByRole("button", { name: "Approve Sam Rivera's GroupMe link" }).click();
  await expect(requests.getByText("No links waiting for you.")).toBeVisible();
});

test("settings explains a GroupMe account that isn't in the group", async ({ page }) => {
  await page.goto("/admin?groupme=not-in-group");
  await expect(page.locator("#groupme").getByRole("alert")).toContainText("isn't in this group's latest export");
});
