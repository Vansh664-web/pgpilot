# MCP Status (verified 2026-12-11)

| Server | Status | Evidence | Intended use | Notes |
|---|---|---|---|---|
| kaggle | Connected/auth OK | `get_accelerator_quota` ok; created+ran notebook `vanshgarg664/pgpilot-dev-check` (COMPLETE) | Remote notebook runs/checkpoints | No interactive shell/file-edit tool in MCP; notebook-mediated only |
| supabase | Connected/auth OK | `list_projects` returned project `PGPilot` (`lnayshhguiljwvkoztzz`, ACTIVE_HEALTHY) | DB/auth/storage/RLS | Use for schema/RLS/storage; never expose service role |
| playwright | Connected | `browser_navigate` succeeded against localhost | UI smoke/screenshots/flows | Used for landing/login/demo screenshots |
| better-design | Connected (tool calls available) | Used earlier in session; one timeout observed on a principle call | UI review/principles | Retry on timeout; not a blocker |
| 21st | Catalog available | Code Mode tool search returns tools | UI component inspiration | Use when building sections/components |
| shadcn | Catalog available | Code Mode tool search returns tools | Core UI primitives | Prefer existing project components first |
| design-skills | Catalog available | Code Mode tool search returns tools | Design lint/review | Use before/after UI changes |
| hueshift | Catalog available | Code Mode tool search returns tools | Palette exploration | Optional |
| motion | Catalog available | Code Mode tool search returns tools | Motion guidance | Use subtle animations only |
| lottie-creator | Catalog available | Code Mode tool search returns tools | Lightweight illustrations | Only when relevant |
| sfxmint | Catalog available | Code Mode tool search returns tools | UI SFX | Avoid noisy/perf-heavy use |
| soundza | Catalog available | Code Mode tool search returns tools | Audio assets | Optional |
| ara3d | Catalog available | Code Mode tool search returns tools | 3D assets | Use only if it improves product |
| context7 | Catalog available | Code Mode tool search returns tools | Official docs lookup | Use before unfamiliar API code |
| exa | Catalog available | Code Mode tool search returns tools | Technical research | Verify current info |
| ddgs | Catalog available | Code Mode tool search returns tools | Web search fallback | Free/keyless |
| libreoffice | Catalog available | Code Mode tool search returns tools | Docs/reports export | Use when needed |
| notion | Not exposed in Code Mode catalog | search returned no notion namespace | Planning/docs | Needs connection/workspace auth if required |
| opencode/automation/generate_image/generate_video | Catalog available | Code Mode tool search returns tools | Orchestration/media jobs | Use as needed |

## Rules
- Do not guess tool names/args; inspect schema first.
- Do not claim remote Kaggle file/shell access beyond notebook API.
- Never expose secrets/service-role keys.
- GitHub push only when user asks.
