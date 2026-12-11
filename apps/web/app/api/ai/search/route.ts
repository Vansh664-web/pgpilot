import { NextResponse } from "next/server";
import { geminiConfigured, generate } from "@/lib/ai/gemini";
import { marketplaceFilters } from "@/lib/ai/fallback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Filters = { city?: string; maxBudget?: number; sharing?: string; food?: boolean };

/** Natural-language marketplace search. Returns filters only, never database rows. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { query?: string };
  const query = String(body.query || "").trim().slice(0, 200);
  if (!query) return NextResponse.json({ error: "Query is required" }, { status: 400 });

  let filters = marketplaceFilters(query);
  let mode: "gemini" | "rules" = "rules";

  if (geminiConfigured()) {
    try {
      const result = await generate({
        system:
          "Extract PG search filters from the visitor's sentence. Reply with JSON only, no markdown: " +
          '{"city": string|null, "maxBudget": number|null, "sharing": "single"|"double"|"triple"|null, "food": boolean|null}. ' +
          "Use Indian rupees for budget. Leave a field null when the sentence does not say it. Never invent a city.",
        contents: [{ role: "user", parts: [{ text: query }] }],
        temperature: 0,
        maxTokens: 120,
      });
      if (result.text) {
        const parsed = JSON.parse(result.text.replace(/```json|```/g, "").trim()) as Filters;
        filters = {
          city: parsed.city || filters.city,
          maxBudget: parsed.maxBudget || filters.maxBudget,
          sharing: parsed.sharing || filters.sharing,
          food: parsed.food ?? filters.food,
        };
        mode = "gemini";
      }
    } catch {
      /* rules parser already ran */
    }
  }

  const parts: string[] = [];
  if (filters.sharing) parts.push(`${filters.sharing} sharing`);
  if (filters.maxBudget) parts.push(`under ₹${filters.maxBudget.toLocaleString("en-IN")}`);
  if (filters.city) parts.push(`in ${filters.city}`);
  if (filters.food) parts.push("with food");

  return NextResponse.json({
    filters,
    mode,
    explanation: parts.length ? `Searching ${parts.join(", ")}.` : "Searching all published PGs.",
  });
}
