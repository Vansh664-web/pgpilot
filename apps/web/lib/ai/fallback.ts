import type { KnowledgeHit } from "./rag";
import type { AiScope } from "./scope";

export type ToolRunView = { name: string; label: string; ok: boolean; summary: Record<string, unknown> };

const inr = (value: unknown) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export function planFallbackTools(scope: AiScope, message: string): string[] {
  if (scope.surface === "marketplace") return ["search_properties"];
  if (scope.surface === "tenant") return ["get_my_tenancy"];

  const m = message.toLowerCase();
  const want: string[] = [];
  if (/revenue|collect|earn/.test(m)) want.push("get_monthly_revenue");
  if (/pending|due|unpaid|overdue|rent/.test(m)) want.push("get_pending_rent");
  if (/occupan|vacan|bed/.test(m)) want.push("get_occupancy");
  if (/expense|spend|cost|salary|bill/.test(m)) want.push("get_expenses");
  if (/checkout|check-out|moving out|notice/.test(m)) want.push("get_upcoming_checkouts");
  if (/booking|enquir|lead|conversion/.test(m)) want.push("get_booking_statistics");
  if (/performance|property compare|which property/.test(m)) want.push("get_property_performance");
  return want.length ? want.slice(0, 3) : ["get_monthly_revenue", "get_occupancy", "get_pending_rent"];
}

export function marketplaceFilters(message: string): {
  city?: string;
  maxBudget?: number;
  sharing?: string;
  food?: boolean;
} {
  const m = message.toLowerCase();
  const filters: { city?: string; maxBudget?: number; sharing?: string; food?: boolean } = {};

  const known = ["agra", "mathura", "delhi", "noida", "gurugram", "jaipur", "pune", "indore", "lucknow", "varanasi"];
  const city = known.find((c) => m.includes(c));
  if (city) filters.city = city.charAt(0).toUpperCase() + city.slice(1);

  const budget = m.match(/(?:under|below|upto|up to|max|within|₹|rs\.?|inr)\s*([\d,]{3,7})/);
  if (budget) filters.maxBudget = Number(budget[1].replace(/,/g, ""));

  if (/single|private room/.test(m)) filters.sharing = "single";
  else if (/triple|3 sharing|three sharing/.test(m)) filters.sharing = "triple";
  else if (/double|2 sharing|two sharing/.test(m)) filters.sharing = "double";

  if (/food|mess|meal|breakfast|dinner/.test(m)) filters.food = true;
  return filters;
}

export type FallbackResult = { reply: string; sources: string[] };

export function fallbackAnswer(args: {
  scope: AiScope;
  message: string;
  runs: { name: string; ok: boolean; data: unknown; summary: Record<string, unknown> }[];
  hits: KnowledgeHit[];
}): FallbackResult {
  const { scope, message, runs, hits } = args;

  if (scope.surface === "marketplace") {
    const run = runs.find((r) => r.name === "search_properties");
    const list = (run?.data as { name: string; city: string; rent: number; food: boolean; vacant: number; slug: string }[]) || [];
    if (!list.length) {
      return {
        reply: "I could not find a stay matching that. Try a wider budget or another city — for example “double sharing under ₹8,000 in Agra”.",
        sources: [],
      };
    }
    const lines = list
      .slice(0, 4)
      .map(
        (p) =>
          `• **${p.name}**, ${p.city} — ${inr(p.rent)}/month, ${p.vacant} bed${p.vacant === 1 ? "" : "s"} free${p.food ? ", food included" : ""}`
      )
      .join("\n");
    return {
      reply: `Here are ${list.length} stays that fit:\n\n${lines}\n\nOpen a listing to see photos, rules and book a visit.`,
      sources: [],
    };
  }

  if (scope.surface === "tenant") {
    const focus =
      /rent|pay|due|deposit/.test(message.toLowerCase())
        ? ["rent", "deposit"]
        : /food|mess|meal|breakfast|dinner/.test(message.toLowerCase())
          ? ["food", "mess"]
          : /complaint|repair|wifi|water|maintenance/.test(message.toLowerCase())
            ? ["complaint", "maintenance"]
            : /book|visit|check.?in/.test(message.toLowerCase())
              ? ["booking", "check-in"]
              : [];
    const relevant = hits
      .filter((h) => !focus.length || focus.some((f) => (h.title + h.text).toLowerCase().includes(f)))
      .slice(0, 2);
    const cited = relevant.length ? relevant.slice(0, 2) : hits.slice(0, 1);
    const body = cited.map((h) => h.text).join("\n\n");
    return {
      reply: `${body || "I could not find that in the property policy yet."}\n\nIf this does not answer it, raise a ticket under Support — the warden replies within a day.`,
      sources: cited.map((h) => h.title),
    };
  }

  const get = (name: string) => runs.find((r) => r.name === name);
  const revenue = get("get_monthly_revenue")?.data as
    | { collected: number; billed: number; collection_rate: number }
    | undefined;
  const pending = get("get_pending_rent")?.data as
    | { total: number; tenants: { name: string; amount: number }[] }
    | undefined;
  const occupancy = get("get_occupancy")?.data as { rate: number; occupied: number; total_beds: number; vacant: number } | undefined;
  const expenses = get("get_expenses")?.data as { total: number; by_category: Record<string, number> } | undefined;
  const checkouts = get("get_upcoming_checkouts")?.data as { name: string; move_out: string }[] | undefined;
  const bookings = get("get_booking_statistics")?.data as
    | { requests: number; confirmed: number; conversion: number; pending: number }
    | undefined;
  const performance = get("get_property_performance")?.data as
    | { property: string; revenue: number; occupancy: number; complaints: number }[]
    | undefined;

  const sections: string[] = [];

  if (revenue) {
    sections.push(
      `**Revenue:** ${inr(revenue.collected)} collected against ${inr(revenue.billed)} billed this month (${revenue.collection_rate}% collection rate).`
    );
  }
  if (pending) {
    const names = pending.tenants.slice(0, 3).map((t) => `${t.name} (${inr(t.amount)})`).join(", ");
    sections.push(`**Pending rent:** ${inr(pending.total)}${names ? ` — ${names}` : ""}.`);
  }
  if (occupancy) {
    sections.push(
      `**Occupancy:** ${occupancy.rate}% — ${occupancy.occupied} of ${occupancy.total_beds} beds occupied, ${occupancy.vacant} vacant.`
    );
  }
  if (expenses) {
    const top = Object.entries(expenses.by_category)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k.replace(/_/g, " ")} ${inr(v)}`)
      .join(", ");
    sections.push(`**Expenses:** ${inr(expenses.total)} this month${top ? ` — ${top}` : ""}.`);
  }
  if (checkouts?.length) {
    sections.push(
      `**Upcoming check-outs:** ${checkouts
        .slice(0, 3)
        .map((c) => `${c.name} on ${c.move_out}`)
        .join(", ")}.`
    );
  }
  if (bookings) {
    sections.push(
      `**Bookings:** ${bookings.requests} requests, ${bookings.confirmed} confirmed (${bookings.conversion}% conversion), ${bookings.pending} awaiting a decision.`
    );
  }
  if (performance?.length) {
    sections.push(
      `**Properties:** ${performance
        .map((p) => `${p.property} ${inr(p.revenue)}, ${p.occupancy}% occupancy, ${p.complaints} open complaint${p.complaints === 1 ? "" : "s"}`)
        .join(" · ")}.`
    );
  }

  if (hits.length) {
    sections.push(`**From your documents:** ${hits[0].text.slice(0, 260)}${hits[0].text.length > 260 ? "…" : ""}`);
  }

  const advice: string[] = [];
  if (pending && pending.total > 0) advice.push(`send a polite reminder for ${inr(pending.total)} pending rent`);
  if (occupancy && occupancy.rate < 85) advice.push("push the vacant beds in the marketplace listing");
  if (expenses && revenue && expenses.total > revenue.collected * 0.4) advice.push("review the top expense categories before month end");

  return {
    reply: `${sections.join("\n\n")}\n\n${
      advice.length ? `Suggested next step: ${advice.join("; ")}.` : "Ask me for a deeper breakdown of any number above."
    }`,
    sources: hits.length ? [hits[0].title] : [],
  };
}
