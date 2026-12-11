import { expect, test } from "@playwright/test";

/**
 * The visitor path: landing → marketplace → one PG. No account needed, so this
 * is the flow that must never depend on a logged-in session.
 */
test.describe("visitor journey", () => {
  test("landing page names the product and offers a way in", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/PGPilot/i);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('a[href="/register"]').first()).toBeVisible();
    await expect(page.locator('a[href="/login"]').first()).toBeVisible();
  });

  test("discover lists PGs and filters by city", async ({ page }) => {
    await page.goto("/discover");
    await expect(page.getByRole("heading", { name: /Find a PG that feels like home/i })).toBeVisible();
    await expect(page.getByText("Sunrise PG", { exact: true }).first()).toBeVisible();

    await page.locator("select").first().selectOption({ label: "Agra" });

    await expect(page.getByText("Sunrise PG", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Maple House PG", { exact: true })).toHaveCount(0);
  });

  test("an impossible filter shows the empty state, not a blank grid", async ({ page }) => {
    await page.goto("/discover");
    await page.getByPlaceholder(/PG name, locality or city/i).fill("zzzz-no-such-pg");
    await expect(page.getByText(/No PGs match these filters/i)).toBeVisible();
    await page.getByRole("button", { name: /Reset filters/i }).click();
    await expect(page.getByText("Sunrise PG", { exact: true }).first()).toBeVisible();
  });

  test("natural-language search fills the marketplace filters", async ({ page }) => {
    await page.goto("/discover");
    await page.locator("#ai-search").fill("double sharing PG in Agra under 7000 with food");
    await page.getByRole("button", { name: /Search with AI/i }).click();
    await expect(page.getByText(/under ₹7,000/i)).toBeVisible({ timeout: 20_000 });
  });

  test("a property page shows rent, amenities and the visit form", async ({ page }) => {
    await page.goto("/pg/sunrise-pg-agra");
    await expect(page.getByRole("heading", { level: 1, name: /Sunrise PG/i })).toBeVisible();
    await expect(page.getByText("₹7,500").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Amenities/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Book a visit/i })).toBeVisible();
    const form = page.locator("form");
    await form.getByPlaceholder(/Your name/i).fill("Test Visitor");
    await form.getByPlaceholder(/Phone number/i).fill("9876543210");
    await form.getByRole("button", { name: /Book a visit \/ Enquire now/i }).click();
    await expect(page.getByText(/demo listing, so no enquiry was sent/i)).toBeVisible();
  });

  test("an unknown slug is a real 404", async ({ page }) => {
    const res = await page.goto("/pg/this-pg-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  });
});

test.describe("owner session boundary", () => {
  test("studio pages send an anonymous visitor to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
  });

  test("finance and AI pages are guarded too", async ({ page }) => {
    for (const path of ["/finance", "/ai"]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
    }
  });
});
