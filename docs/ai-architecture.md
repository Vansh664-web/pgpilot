# AI architecture

Models (env-overridable): chat `gemini-3.5-flash-lite`, embeddings
`gemini-embedding-001` at 768 dimensions (matches the `vector(768)` columns).

## Surfaces

1. **Owner assistant** (`/ai`, `surface: "owner"`) — allowed tools:
   `get_monthly_revenue`, `get_pending_rent`, `get_occupancy`, `get_expenses`,
   `get_property_performance`, `get_upcoming_checkouts`, `get_booking_statistics`.
2. **Tenant assistant** (`surface: "tenant"`) — `get_my_tenancy` only
   (own rent, deposit, policy). No cross-tenant data, no financial tools.
3. **Marketplace search** (`/api/ai/search`) — natural-language filters
   ("2bhk under 8000 near metro in Agra with wifi") → structured filters
   (city, budget, sharing, amenities, gender) → query. No LLM required for the
   core path.

## Scope resolution

`lib/ai/scope.ts` derives the scope from the authenticated session and the
route, never from the request body. The tool registry in `lib/ai/tools.ts`
registers owner tools only for owner scope and drops everything else. There is
no tool that issues refunds, alters invoices, or sends bulk messages; the
closest action (send rent reminder) is a draft the human sends.

## RAG pipeline (knowledge base)

upload → validate (`lib/ai/` ingest path, size/type limits) → extract text →
chunk → embed (`gemini-embedding-001`) → `knowledge_chunks` (org-scoped) with a
`vector(768)` embedding → retrieval by cosine distance restricted to the
caller's `organization_id` → answer generated with the chunks as context, with
sources listed. Verified end-to-end: retrieval score 0.757 (relevant) vs 0.551
(irrelevant) on the seeded corpus.

## Failure behavior

- Missing `GEMINI_API_KEY` or a Gemini error/timeout → `lib/ai/fallback.ts`
  returns a deterministic, clearly-labelled demo answer (`mode: "demo"`); the
  route never 500s because of the model.
- Marketplace search is rules-first: if rules parse the query, Gemini is not
  called; otherwise a 2.5s race bounds model latency, then the rules answer is
  used. Measured: ~3ms p50.
- Every tool call is logged to `ai_tool_runs` (user, tool, args, ok/error,
  latency) for audit; conversations to `ai_conversations`/`messages`.

## Guardrails

- Tool arguments validated before execution; unknown args rejected.
- No free-form SQL: tools are hand-written, parameterised queries.
- Org isolation enforced twice — in the tool implementation (explicit
  `organization_id` filter) and by RLS on the underlying tables for direct
  client access.
- PII minimisation: tenant payloads carry name/room/amount only.
- Numbers in answers always come from tool output, never from model memory.
