# MCP tooling usage

Project-specific MCP servers used during PGPilot development. Verified 2026-12-11/12.

| Server | Status | Used for | Notes |
|---|---|---|---|
| supabase | Connected/auth OK | schema, RLS, migrations (`apply_migration`), `get_advisors`, live lifecycle tests | Project `PGPilot` (`lnayshhguiljwvkoztzz`). Never expose the service-role key; MCP executes as the project owner. |
| playwright | Connected | E2E test authoring reference; screenshot checks | E2E suite itself runs via `npx playwright test` |
| kaggle | Connected/auth OK | Remote notebook execution on Kaggle GPUs/CPU | See `kaggle-remote-workspace.md`; no interactive shell — notebook-mediated only |
| better-design | Connected | Design review, spacing/comprehension checks | Can be slow; retry on timeout |
| context7 | Catalog available | Library docs lookup | Prefer over memory for API facts |
| ddgs / exa | Catalog available | Web research fallback | Prefer keyless ddgs |
| shadcn / 21st | Catalog available | UI primitives & sections | Web app keeps its own hand-rolled components; do not re-skin |
| libreoffice | Catalog available | Docs/report export | Unused so far |
| sfxmint / soundza | Catalog available | SFX/music | No product surface yet |
| motion / lottie-creator | Catalog available | Animation | Not used in prod build |

## Triage rules

- Inspect each tool's schema before calling it (`search` in Code Mode); never guess arguments.
- Do not claim a capability MCP cannot do — e.g. Kaggle MCP has no interactive
  shell; all remote work goes through saved notebooks.
- Web research stays keyless (ddgs first); exa only for deep technical lookups.
- Secrets never transit MCP arguments in plaintext where avoidable; Supabase
  service role stays server-side and in `.env.local` only.

## Known limitations (as of 2026-12-12)

- Supabase MCP cannot run the Playwright suite or the AI calls; live Gemini
  behavior is verified by hand against the API.
- Kaggle MCP cannot push to GitHub; the Kaggle remote is a scratch environment
  only. Source of truth is this repository.
- The service-role key in `.env.local` belongs to a *different* Supabase
  project (auth OK against `iykagwtokopgeawgruuk`, 401 on `lnayshhguiljwvkoztzz`).
  Until the correct key is supplied, API-level integration tests that need the
  service role cannot run; everything above was verified with anon-key access,
  SQL, and the Playwright suite.

