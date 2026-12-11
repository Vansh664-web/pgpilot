import type { SupabaseClient } from "@supabase/supabase-js";
import type { AiScope } from "./scope";

export type ToolContext = {
  db: SupabaseClient | null;
  scope: AiScope;
  conversationId?: string | null;
};

export type ToolOutcome = {
  ok: boolean;
  data: unknown;
  summary: Record<string, unknown>;
  error?: string;
};

type ToolDef = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  surfaces: AiScope["surface"][];
  roles?: AiScope["role"][];
};

const empty = { type: "OBJECT", properties: {} } as const;

export const TOOL_DEFS: ToolDef[] = [
  {
    name: "get_monthly_revenue",
    description: "Collected and billed rent revenue for the current month, with collection rate.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_pending_rent",
    description: "Unpaid or partially paid rent for this month, with tenant names and amounts.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_occupancy",
    description: "Bed occupancy across the selected property: total, occupied, vacant and percentage.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_expenses",
    description: "Expenses for the current month grouped by category.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_property_performance",
    description: "Per-property revenue, occupancy and open complaints for the current month.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_upcoming_checkouts",
    description: "Tenants on notice or with a move-out date in the next 60 days.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_booking_statistics",
    description: "Booking requests this month by status and conversion rate.",
    parameters: empty,
    surfaces: ["owner"],
  },
  {
    name: "get_my_tenancy",
    description: "The signed-in tenant's room, bed, rent, deposit, rent due day and next payment status.",
    parameters: empty,
    surfaces: ["tenant"],
  },
  {
    name: "search_properties",
    description: "Search published PGs by city, budget, sharing type and food. Returns public listings only.",
    parameters: {
      type: "OBJECT",
      properties: {
        city: { type: "STRING", description: "City name, for example Agra" },
        max_budget: { type: "NUMBER", description: "Maximum monthly rent in rupees" },
        sharing: { type: "STRING", description: "single, double or triple" },
        food: { type: "BOOLEAN", description: "Only PGs with food included" },
      },
    },
    surfaces: ["marketplace"],
  },
];

export function toolsFor(scope: AiScope) {
  return TOOL_DEFS.filter(
    (t) => t.surfaces.includes(scope.surface) && (!t.roles || t.roles.includes(scope.role))
  ).map(({ name, description, parameters }) => ({ name, description, parameters }));
}

export function toolLabel(name: string): string {
  const labels: Record<string, string> = {
    get_monthly_revenue: "Checked monthly revenue",
    get_pending_rent: "Checked pending rent",
    get_occupancy: "Checked occupancy",
    get_expenses: "Checked expenses",
    get_property_performance: "Checked property performance",
    get_upcoming_checkouts: "Checked upcoming checkouts",
    get_booking_statistics: "Checked booking statistics",
    get_my_tenancy: "Checked your tenancy",
    search_properties: "Searched PGs",
  };
  return labels[name] || name.replace(/_/g, " ");
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}
function monthStart(): string {
  return new Date().toISOString().slice(0, 7) + "-01";
}
function monthEnd(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}
function num(value: unknown): number {
  const n = Number(value || 0);
  return Number.isFinite(n) ? n : 0;
}

const DEMO = {
  revenue: { collected: 284500, billed: 303100, collection_rate: 93.9, month: "December 2026" },
  pending: {
    total: 18600,
    tenants: [
      { name: "Rohit Kumar", room: "201", amount: 8000, days_late: 6 },
      { name: "Neha Singh", room: "104", amount: 5600, days_late: 3 },
      { name: "Arjun Patel", room: "203", amount: 5000, days_late: 1 },
    ],
  },
  occupancy: { total_beds: 34, occupied: 30, vacant: 3, reserved: 1, rate: 88.2 },
  expenses: {
    total: 96400,
    by_category: { groceries: 41200, cook_salary: 18000, electricity: 14800, wifi: 4200, repairs: 9200, cleaning: 9000 },
  },
  checkouts: [
    { name: "Rohit Kumar", room: "201", move_out: "2026-12-20", notice: true },
    { name: "Sana Khan", room: "105", move_out: "2026-12-31", notice: true },
    { name: "Arjun Patel", room: "203", move_out: "2027-01-15", notice: false },
  ],
  bookings: { requests: 12, approved: 5, confirmed: 4, rejected: 2, pending: 1, conversion: 33.3 },
};

const DEMO_PROPERTIES = [
  { name: "Sunrise PG", city: "Agra", sharing: "double", rent: 7500, food: true, vacant: 3, rating: 4.6, slug: "sunrise-pg" },
  { name: "Mehta Residency", city: "Agra", sharing: "single", rent: 9500, food: false, vacant: 1, rating: 4.4, slug: "mehta-residency" },
  { name: "Gokul Boys Hostel", city: "Mathura", sharing: "triple", rent: 5200, food: true, vacant: 6, rating: 4.1, slug: "gokul-boys-hostel" },
  { name: "Nirmal Girls PG", city: "Agra", sharing: "double", rent: 6800, food: true, vacant: 2, rating: 4.7, slug: "nirmal-girls-pg" },
];

function allow(scope: AiScope): void {
  if (scope.mode === "demo") return;
  if (!scope.organizationId) throw new Error("NOT_ALLOWED");
}

async function ownerPayments(db: SupabaseClient, scope: AiScope) {
  allow(scope);
  let q = db
    .from("payments")
    .select("id, tenant_id, property_id, amount_due, amount_paid, status, month")
    .eq("month", monthStart());
  if (scope.propertyId) q = q.eq("property_id", scope.propertyId);
  return q;
}

async function logRun(ctx: ToolContext, run: {
  tool: string;
  args: Record<string, unknown>;
  outcome: ToolOutcome;
  duration: number;
}): Promise<void> {
  if (!ctx.db || ctx.scope.mode !== "live") return;
  try {
    await ctx.db.from("ai_tool_runs").insert({
      organization_id: ctx.scope.organizationId,
      user_id: ctx.scope.userId,
      conversation_id: ctx.conversationId || null,
      tool_name: run.tool,
      arguments: run.args,
      result_summary: run.outcome.summary,
      allowed: run.outcome.ok,
      duration_ms: Math.round(run.duration),
      error: run.outcome.error || null,
    });
  } catch {
    /* logging must never break an answer */
  }
}

export async function runTool(name: string, args: Record<string, unknown>, ctx: ToolContext): Promise<ToolOutcome> {
  const started = performance.now();
  const def = TOOL_DEFS.find((t) => t.name === name);
  let outcome: ToolOutcome;

  try {
    if (!def || !def.surfaces.includes(ctx.scope.surface)) throw new Error("TOOL_NOT_ALLOWED");
    if (def.roles && !def.roles.includes(ctx.scope.role)) throw new Error("ROLE_NOT_ALLOWED");
    outcome = await execute(name, args || {}, ctx);
  } catch (error) {
    outcome = {
      ok: false,
      data: null,
      summary: { denied: true },
      error: error instanceof Error ? error.message : "TOOL_FAILED",
    };
  }

  await logRun(ctx, { tool: name, args: args || {}, outcome, duration: performance.now() - started });
  return outcome;
}

async function execute(name: string, args: Record<string, unknown>, ctx: ToolContext): Promise<ToolOutcome> {
  const { scope } = ctx;
  const db = ctx.db;

  if (name === "search_properties") {
    const city = String(args.city || "").trim();
    const maxBudget = args.max_budget ? num(args.max_budget) : null;
    const sharing = String(args.sharing || "").toLowerCase();
    const food = args.food === true;

    if (scope.mode === "live" && db) {
      let q = db.from("properties").select("id, name, city, slug, amenities, public_description");
      if (city) q = q.ilike("city", `%${city}%`);
      const { data } = await q.limit(25);
      const properties = data || [];
      const results = [] as typeof DEMO_PROPERTIES;
      for (const p of properties) {
        const { data: rooms } = await db
          .from("rooms")
          .select("id, room_type, monthly_rent")
          .eq("property_id", p.id);
        const { data: beds } = await db.from("beds").select("status").eq("property_id", p.id);
        const rent = Math.min(...(rooms || []).map((r: { monthly_rent: number }) => num(r.monthly_rent)), Number.POSITIVE_INFINITY);
        const vacant = (beds || []).filter((b: { status: string }) => b.status === "vacant").length;
        const amenityText = JSON.stringify(p.amenities || []).toLowerCase();
        if (maxBudget && Number.isFinite(rent) && rent > maxBudget) continue;
        if (sharing && !(rooms || []).some((r: { room_type: string }) => r.room_type === sharing)) continue;
        if (food && !/food|mess|meal/.test(amenityText + " " + String(p.public_description || "").toLowerCase())) continue;
        results.push({
          name: p.name,
          city: p.city || "",
          sharing: sharing || "any",
          rent: Number.isFinite(rent) ? rent : 0,
          food: /food|mess|meal/.test(amenityText),
          vacant,
          rating: 0,
          slug: p.slug || p.id,
        });
      }
      return {
        ok: true,
        data: results.slice(0, 8),
        summary: { count: results.length, city: city || "any", max_budget: maxBudget },
      };
    }

    const results = DEMO_PROPERTIES.filter(
      (p) =>
        (!city || p.city.toLowerCase().includes(city.toLowerCase())) &&
        (!maxBudget || p.rent <= maxBudget) &&
        (!sharing || p.sharing === sharing) &&
        (!food || p.food)
    );
    return { ok: true, data: results, summary: { count: results.length, city: city || "any", demo: true } };
  }

  if (scope.mode === "demo") {
    if (name === "get_monthly_revenue") return { ok: true, data: { ...DEMO.revenue, demo: true }, summary: { collected: DEMO.revenue.collected, demo: true } };
    if (name === "get_pending_rent") return { ok: true, data: { ...DEMO.pending, demo: true }, summary: { total: DEMO.pending.total, tenants: DEMO.pending.tenants.length, demo: true } };
    if (name === "get_occupancy") return { ok: true, data: { ...DEMO.occupancy, demo: true }, summary: { rate: DEMO.occupancy.rate, demo: true } };
    if (name === "get_expenses") return { ok: true, data: { ...DEMO.expenses, demo: true }, summary: { total: DEMO.expenses.total, demo: true } };
    if (name === "get_property_performance") {
      return {
        ok: true,
        data: [
          { property: "Sunrise PG", revenue: 284500, occupancy: 88.2, complaints: 2 },
          { property: "Sunrise PG Annexe", revenue: 126000, occupancy: 92.0, complaints: 0 },
        ],
        summary: { properties: 2, demo: true },
      };
    }
    if (name === "get_upcoming_checkouts") return { ok: true, data: { ...DEMO.checkouts, demo: true }, summary: { count: DEMO.checkouts.length, demo: true } };
    if (name === "get_booking_statistics") return { ok: true, data: { ...DEMO.bookings, demo: true }, summary: { requests: DEMO.bookings.requests, demo: true } };
    if (name === "get_my_tenancy") {
      return {
        ok: true,
        data: {
          name: "Rahul Sharma",
          property: "Sunrise PG",
          room: "101",
          bed: "A",
          rent: 8000,
          deposit: 8000,
          due_day: 5,
          next_payment: "December 2026 · ₹8,420 incl. electricity · due 5 Dec",
          status: "paid",
          demo: true,
        },
        summary: { rent: 8000, status: "paid", demo: true },
      };
    }
  }

  if (!db) throw new Error("DATABASE_NOT_CONFIGURED");

  if (name === "get_monthly_revenue") {
    const { data, error } = await ownerPayments(db, scope);
    if (error) throw new Error(error.message);
    const paid = (data || []).filter((p: { status: string }) => p.status === "paid");
    const collected = paid.reduce((s: number, p: { amount_paid: number }) => s + num(p.amount_paid), 0);
    const billed = (data || []).reduce((s: number, p: { amount_due: number }) => s + num(p.amount_due), 0);
    return {
      ok: true,
      data: { collected, billed, collection_rate: billed ? Math.round((collected / billed) * 1000) / 10 : 0, invoices: data?.length || 0 },
      summary: { collected, billed },
    };
  }

  if (name === "get_pending_rent") {
    const { data, error } = await ownerPayments(db, scope);
    if (error) throw new Error(error.message);
    const rows = (data || []).filter((p: { status: string }) => ["pending", "overdue", "partial"].includes(p.status));
    const ids = rows.map((r: { tenant_id: string }) => r.tenant_id).filter(Boolean);
    const { data: tenants } = ids.length
      ? await db.from("tenants").select("id, full_name, bed_id").in("id", ids)
      : { data: [] };
    const byId = new Map((tenants || []).map((t: { id: string; full_name: string; bed_id: string | null }) => [t.id, t]));
    const list = rows.map((r: { tenant_id: string; amount_due: number; amount_paid: number; status: string }) => {
      const t = byId.get(r.tenant_id) as { full_name?: string } | undefined;
      return {
        name: t?.full_name || "Tenant",
        amount: Math.max(num(r.amount_due) - num(r.amount_paid), 0),
        status: r.status,
      };
    });
    const total = list.reduce((s: number, r: { amount: number }) => s + r.amount, 0);
    return { ok: true, data: { total, tenants: list.slice(0, 10), count: list.length }, summary: { total, count: list.length } };
  }

  if (name === "get_occupancy") {
    let bq = db.from("beds").select("status");
    if (scope.propertyId) bq = bq.eq("property_id", scope.propertyId);
    const { data: beds, error } = await bq;
    if (error) throw new Error(error.message);
    const total = beds?.length || 0;
    const occupied = (beds || []).filter((b: { status: string }) => b.status === "occupied").length;
    const reserved = (beds || []).filter((b: { status: string }) => b.status === "reserved").length;
    const rate = total ? Math.round((occupied / total) * 1000) / 10 : 0;
    return { ok: true, data: { total_beds: total, occupied, vacant: total - occupied - reserved, reserved, rate }, summary: { rate, total } };
  }

  if (name === "get_expenses") {
    let q = db
      .from("expenses")
      .select("category, amount")
      .gte("incurred_on", monthStart())
      .lte("incurred_on", monthEnd());
    if (scope.propertyId) q = q.eq("property_id", scope.propertyId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const byCategory: Record<string, number> = {};
    (data || []).forEach((e: { category: string; amount: number }) => {
      byCategory[e.category] = (byCategory[e.category] || 0) + num(e.amount);
    });
    const total = Object.values(byCategory).reduce((s, v) => s + v, 0);
    return { ok: true, data: { total, by_category: byCategory }, summary: { total } };
  }

  if (name === "get_property_performance") {
    const ids = scope.propertyIds;
    if (!ids.length) throw new Error("NO_PROPERTY_SCOPE");
    const { data: properties } = await db.from("properties").select("id, name").in("id", ids);
    const rows = [];
    for (const p of properties || []) {
      const { data: pays } = await db.from("payments").select("amount_paid").eq("property_id", p.id).eq("month", monthStart());
      const { data: beds } = await db.from("beds").select("status").eq("property_id", p.id);
      const { data: tickets } = await db.from("maintenance_tickets").select("id").eq("property_id", p.id).eq("status", "open");
      const revenue = (pays || []).reduce((s: number, x: { amount_paid: number }) => s + num(x.amount_paid), 0);
      const occupied = (beds || []).filter((b: { status: string }) => b.status === "occupied").length;
      rows.push({
        property: p.name,
        revenue,
        occupancy: beds?.length ? Math.round((occupied / beds.length) * 1000) / 10 : 0,
        complaints: tickets?.length || 0,
      });
    }
    return { ok: true, data: rows, summary: { properties: rows.length } };
  }

  if (name === "get_upcoming_checkouts") {
    let q = db
      .from("tenants")
      .select("full_name, bed_id, move_out_date, notice_date, status")
      .gte("move_out_date", today())
      .lte("move_out_date", new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10));
    if (scope.propertyId) q = q.eq("property_id", scope.propertyId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return {
      ok: true,
      data: (data || []).map((t: { full_name: string; bed_id: string | null; move_out_date: string; notice_date: string | null }) => ({
        name: t.full_name,
        move_out: t.move_out_date,
        notice: Boolean(t.notice_date),
      })),
      summary: { count: data?.length || 0 },
    };
  }

  if (name === "get_booking_statistics") {
    let q = db.from("bookings").select("status, created_at");
    if (scope.propertyId) q = q.eq("property_id", scope.propertyId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const rows = data || [];
    const count = (s: string) => rows.filter((b: { status: string }) => b.status === s).length;
    const confirmed = count("confirmed") + count("completed");
    const conversion = rows.length ? Math.round((confirmed / rows.length) * 1000) / 10 : 0;
    return {
      ok: true,
      data: { requests: rows.length, pending: count("pending"), approved: count("approved"), confirmed, rejected: count("rejected"), conversion },
      summary: { requests: rows.length, conversion },
    };
  }

  if (name === "get_my_tenancy") {
    if (!scope.userId) throw new Error("NOT_ALLOWED");
    const { data: auth } = await db.auth.getUser();
    const email = auth?.user?.email;
    if (!email) throw new Error("NOT_ALLOWED");
    const { data: tenant } = await db
      .from("tenants")
      .select("full_name, bed_id, monthly_rent, security_deposit, rent_due_day, status, move_in_date")
      .eq("email", email)
      .maybeSingle();
    if (!tenant) return { ok: true, data: { linked: false }, summary: { linked: false } };
    return { ok: true, data: { ...tenant, linked: true }, summary: { linked: true } };
  }

  throw new Error("TOOL_NOT_IMPLEMENTED");
}
