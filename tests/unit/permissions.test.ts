import { describe, expect, it } from "vitest";
import { runTool, toolsFor, TOOL_DEFS } from "@/lib/ai/tools";
import type { AiScope } from "@/lib/ai/scope";
import { bookingError, canManage } from "@/lib/bookings/server";

function scope(overrides: Partial<AiScope> = {}): AiScope {
  return {
    mode: "demo",
    surface: "owner",
    role: "owner",
    userId: null,
    organizationIds: [],
    organizationId: null,
    propertyIds: [],
    propertyId: null,
    demoOrgId: "demo",
    ...overrides,
  };
}

const ctx = (overrides: Partial<AiScope> = {}) => ({ db: null, scope: scope(overrides) });

describe("AI tool permissions", () => {
  it("gives the owner surface exactly the seven owner tools", () => {
    expect(toolsFor(scope()).map((t) => t.name).sort()).toEqual([
      "get_booking_statistics",
      "get_expenses",
      "get_monthly_revenue",
      "get_occupancy",
      "get_pending_rent",
      "get_property_performance",
      "get_upcoming_checkouts",
    ]);
  });

  it("gives a tenant only their own tenancy tool", () => {
    expect(toolsFor(scope({ surface: "tenant", role: "tenant" })).map((t) => t.name)).toEqual(["get_my_tenancy"]);
  });

  it("gives the marketplace only property search", () => {
    expect(toolsFor(scope({ surface: "marketplace", role: "visitor" })).map((t) => t.name)).toEqual(["search_properties"]);
  });

  it("denies a call whose surface does not own the tool", async () => {
    const result = await runTool("get_my_tenancy", {}, ctx());
    expect(result.ok).toBe(false);
    expect(result.error).toBe("TOOL_NOT_ALLOWED");
    expect(result.summary).toMatchObject({ denied: true });
  });

  it("denies a tool that does not exist", async () => {
    expect((await runTool("drop_all_tables", {}, ctx())).error).toBe("TOOL_NOT_ALLOWED");
  });

  it("keeps every tool on an explicit surface", () => {
    for (const tool of TOOL_DEFS) expect(tool.surfaces.length).toBeGreaterThan(0);
  });
});

describe("marketplace search filtering (demo)", () => {
  it("filters by city and budget together", async () => {
    const result = await runTool("search_properties", { city: "Agra", max_budget: 7000 }, ctx({ surface: "marketplace", role: "visitor" }));
    expect(result.ok).toBe(true);
    const rows = result.data as { city: string; rent: number }[];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.city).toBe("Agra");
      expect(row.rent).toBeLessThanOrEqual(7000);
    }
  });

  it("filters by sharing type", async () => {
    const result = await runTool("search_properties", { sharing: "single" }, ctx({ surface: "marketplace", role: "visitor" }));
    const rows = result.data as { sharing: string }[];
    expect(rows.every((r) => r.sharing === "single")).toBe(true);
  });
});

describe("booking permissions and error mapping", () => {
  it("lets an owner or manager manage a property in their scope only", () => {
    expect(canManage({ role: "owner", propertyIds: ["p1"] }, "p1")).toBe(true);
    expect(canManage({ role: "manager", propertyIds: ["p1"] }, "p1")).toBe(true);
    expect(canManage({ role: "tenant", propertyIds: ["p1"] }, "p1")).toBe(false);
    expect(canManage({ role: "owner", propertyIds: ["p1"] }, "p2")).toBe(false);
  });

  it("maps each booking error code to the right HTTP status", async () => {
    const cases: [string, number][] = [
      ["NOT_ALLOWED", 403],
      ["BOOKING_NOT_FOUND", 404],
      ["PROPERTY_NOT_FOUND", 404],
      ["BED_OCCUPIED", 409],
      ["BED_RESERVED", 409],
      ["BOOKING_NOT_CONFIRMED", 409],
      ["INVALID_STATE", 409],
      ["SOMETHING_ELSE", 500],
    ];
    for (const [code, status] of cases) {
      const res = bookingError(new Error(code));
      expect(res.status).toBe(status);
    }
  });

  it("returns a human message, not the raw code", async () => {
    const res = bookingError(new Error("BED_OCCUPIED"));
    const body = (await res.json()) as { error: string; code: string };
    expect(body.code).toBe("BED_OCCUPIED");
    expect(body.error).toContain("active tenant");
  });
});
