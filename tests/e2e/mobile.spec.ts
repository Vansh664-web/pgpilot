import { expect, test } from "@playwright/test";

/**
 * 390 px is the width the marketplace gets from Instagram and WhatsApp
 * in-app browsers. A sideways scrollbar here loses the booking.
 */
test.use({ viewport: { width: 390, height: 844 } });

const pages = [
  { path: "/", name: "landing" },
  { path: "/discover", name: "discover" },
  { path: "/pg/sunrise-pg-agra", name: "property" },
  { path: "/login", name: "owner login" },
  { path: "/portal/login", name: "tenant login" },
];

async function horizontalOverflow(page: import("@playwright/test").Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.describe("mobile layout", () => {
  for (const { path, name } of pages) {
    test(`${name} does not scroll sideways at 390px`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle").catch(() => {});
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    });
  }

  test("marketplace controls stay tappable", async ({ page }) => {
    await page.goto("/discover");
    const ai = page.getByRole("button", { name: /Search with AI/i });
    const box = await ai.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(40);

    const input = page.locator("#ai-search");
    const inputBox = await input.boundingBox();
    expect(inputBox!.height).toBeGreaterThanOrEqual(36);

    await page.locator("select").first().selectOption({ label: "Agra" });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });

  test("owner login is usable one-handed", async ({ page }) => {
    await page.goto("/login");
    const email = page.getByPlaceholder(/you@example\.com/i).first();
    await expect(email).toBeVisible();
    const box = await email.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(40);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });
});
