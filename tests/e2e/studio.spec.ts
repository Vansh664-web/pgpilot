import { expect, test } from "@playwright/test";

/**
 * The studio is session-gated twice: middleware checks that a cookie exists,
 * and the layout validates it with Supabase. A forged cookie must therefore
 * end at the login screen, and privileged APIs must keep refusing it.
 */
const FAKE = "e2e-forged-session";

test.describe("forged session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: "pgpilot_session", value: FAKE, url: baseURL! }]);
  });

  test("dashboard falls back to login when the cookie is not a real session", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=(%2F|\/)dashboard/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
  });

  test("a forged cookie cannot decide a booking", async ({ request }) => {
    const res = await request.post("/api/bookings/00000000-0000-0000-0000-000000000000/decision", {
      data: { approve: true },
    });
    expect(res.status()).toBe(401);
    expect((await res.json()).error).toMatch(/sign in/i);
  });

  test("a forged cookie cannot create a payment link", async ({ request }) => {
    const res = await request.post("/api/bookings/00000000-0000-0000-0000-000000000000/payment-link", {
      data: {},
    });
    expect(res.status()).toBe(401);
  });
});

test.describe("owner assistant contract", () => {
  test("answers a rent question from whitelisted tools in demo mode", async ({ request }) => {
    const res = await request.post("/api/ai/chat", {
      data: { message: "How much rent is pending this month?", surface: "owner" },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.mode).toBe("demo");
    expect(body.reply).toMatch(/pending rent/i);
    expect(body.tools.map((tool: { name: string }) => tool.name)).toContain("get_pending_rent");
    expect(body.sources.length).toBeGreaterThan(0);
  });

  test("a tenant question never receives owner tools", async ({ request }) => {
    const res = await request.post("/api/ai/chat", {
      data: { message: "What is my rent and my PG policy?", surface: "tenant" },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    for (const tool of body.tools as { name: string }[]) {
      expect(tool.name).toBe("get_my_tenancy");
    }
  });

  test("rejects an empty message", async ({ request }) => {
    const res = await request.post("/api/ai/chat", { data: { message: "   " } });
    expect(res.status()).toBe(400);
  });
});
