# AlphaBrief — Project Context for Claude Code

> Read this file, then `progress.md`, at the start of EVERY session. Then open the session prompt in `prompts/`.

## What we're building
**AlphaBrief** — an AI due-diligence copilot for Bittensor dTAO subnet stakers. Paste a subnet ("SN64") or ask a question
("Which inference subnets have verifiable revenue?") and get a cited brief in ~60s: on-chain facts, a
**Claims vs Evidence** table (Verified / Contradicted / Unverified, every row linked to a source), social momentum,
builder activity, a transparent traction score, risks, and watchlist alerts on Telegram. Every report is
archived as tamper-evident "receipts" on decentralized storage.

Entry for the **2026 Bittensor Global Hackathon** (Federation / Opentensor Foundation, on HackQuest),
**Track: "Build with Bittensor Subnets"** ($1,500 / $1,000 + 5 × $100 community-vote prizes).
Deadline: **Jan 12, 2027** (confirm exact time on HackQuest). Internal target: submittable v1 on **Dec 19**, final update **Jan 9–10**.
Solo dev: Sirhid (Zaria, Nigeria, WAT / UTC+1). See `docs/hackathon-brief.md` for rules and scoring.

## Official Track 3 judging (100 pts + up to 10 bonus = 110 max)
| Criterion | Weight | How AlphaBrief must prove it |
|---|---|---|
| Product relevance & utility | 20 | Real staker pain (132 subnets, little verified revenue); live users on /stats |
| Effective use of Bittensor subnets | 20 | 4 subnets doing core work, each visible in the UI "Subnet Receipts" panel |
| Creativity & innovation | 15 | Claims-vs-Evidence verification + hash-anchored receipts; not a chat wrapper |
| Technical execution & reliability | 15 | Tests, evals, graceful degradation per subnet, CI green |
| Product design & UX | 10 | Fast explorer, streaming report, shareable OG cards, mobile-friendly |
| Competitive advantage | 10 | /advantage page: measured per-brief cost on subnets vs centralized equivalents |
| Growth & commercialization | 10 | Free tier + Pro + pay-per-brief + API/MCP; launch channels; usage numbers |
| **Bonus: multiple subnets** | +3 / +6 / +8 / +10 | 2 / 3 / 4 / 5+ distinct subnets. **Target: 4 (+8).** Same subnet with many endpoints = 1. Superficial/redundant/decorative integrations do NOT count. |

## The 4 subnet integrations (each MUST be functional, demonstrable, and core)
| # | Subnet | Product | Distinct job in AlphaBrief | Env var |
|---|---|---|---|---|
| 1 | **SN64 Chutes** | OpenAI-compatible inference, `https://llm.chutes.ai/v1` | The reasoning engine: agent planning, claim extraction, verdicts, summaries, sentiment classification | `CHUTES_API_KEY` |
| 2 | **SN22 Desearch** | Web/X search + page extract API (`desearch-js`) | **Targeted evidence retrieval**: find a team's public claims and the pages that confirm/contradict them; extract page text | `DESEARCH_API_KEY` |
| 3 | **SN13 Data Universe** (Macrocosmos) | On-demand Reddit + X post data (`macrocosmos` SDK / `https://sn13.api.macrocosmos.ai`) | **Quantitative social signal**: post volume over 7/30 days, Reddit coverage, sentiment mix → "Social Momentum" score component | `MACROCOSMOS_API_KEY` |
| 4 | **SN75 Hippius** | S3-compatible decentralized storage (`https://s3.hippius.com`) | **Receipts**: every report JSON and every evidence snapshot is stored content-addressed (sha256); report pages show hash + "verify" link; protects against link rot | `HIPPIUS_S3_ACCESS_KEY`, `HIPPIUS_S3_SECRET_KEY`, `HIPPIUS_BUCKET` |
| (5, stretch) | SN1 Apex (Macrocosmos) | Web-grounded inference | Independent "red-team reviewer" that critiques the Chutes draft. Only ship if it does a job Chutes can't do; otherwise skip — a redundant 5th can hurt credibility | `MACROCOSMOS_API_KEY` |

Non-subnet data sources (do NOT count toward the bonus, do not claim they do): **Taostats API** (`TAOSTATS_API_KEY`),
**Bittensor chain reads** via our FastAPI service (bittensor Python SDK, Finney mainnet, read-only), **GitHub REST**.

## Networks — what runs where (no mainnet TAO is ever spent)
- Subnet APIs (Chutes, Desearch, Macrocosmos, Hippius) are **mainnet subnets consumed through their hosted APIs**, paid in USD credits — no wallet, no TAO.
- Chain reads: **Finney mainnet, read-only** via public RPC. No keys, no transactions.
- Optional stake demo: **testnet only** (`btcli ... --network test`), test TAO only, signed in the user's browser extension. Never mainnet.
- This track does NOT require registering a subnet or a NetUID.

## Stack
- `apps/web`: Next.js 15 (App Router), TypeScript strict, Tailwind, shadcn/ui, Recharts, zod, OpenAI SDK (baseURL → Chutes), `desearch-js`, `macrocosmos` (npm), `@aws-sdk/client-s3` (→ Hippius), grammY (Telegram), Vitest, Playwright.
- `services/chain`: Python 3.11+, FastAPI, `bittensor` (latest), pydantic, pytest. Read-only.
- Supabase Postgres + Auth + RLS. Migrations in `supabase/migrations`.
- Deploy: Vercel (web), Render/Railway/Fly (chain service), Supabase cloud. Scheduled jobs: Vercel Cron (daily) + GitHub Actions schedule (hourly alerts) if Hobby-plan cron limits bite.

## Repo layout
```
apps/web/                 Next.js app
  src/lib/subnets/        one module per subnet: chutes.ts, desearch.ts, sn13.ts, hippius.ts (+ registry.ts)
  src/lib/agent/          tools, report schema, orchestrator
services/chain/           FastAPI bittensor read service
supabase/migrations/      SQL
docs/                     hackathon-brief, costs-and-networks, architecture, integrations, scoring, demo-script, pitch, CHANGELOG
prompts/                  session prompts (this pack)
CLAUDE.md  progress.md  DISCLOSURE.md  README.md  LICENSE
```

## Engineering rules
1. **Verify before coding.** Every external API (Chutes models, Desearch methods, Macrocosmos SDK, Hippius S3 behavior, Taostats endpoints, bittensor SDK read calls) changes often. Check live docs / installed package types FIRST and record exact endpoints, methods, limits and prices in `docs/integrations.md`.
2. **Subnet registry.** Every subnet call goes through `src/lib/subnets/registry.ts#track()` which logs `{subnet, netuid, operation, latency_ms, units, est_cost_usd, ok}` into `usage_events`. This powers the "Subnet Receipts" panel, `/stats` and `/advantage`. No untracked subnet calls.
3. **Every LLM-generated claim** carries ≥1 evidence URL or is labeled "Unverified". Reject/repair otherwise.
4. **Graceful degradation per subnet.** If one subnet fails, the brief still renders with a visible banner naming what's missing.
5. Secrets via env only; update `.env.example` when adding a var; never log keys; nothing secret client-side.
6. Cache external calls (Supabase tables or TTL cache); exponential backoff; respect rate limits (SN13: ~100 req/hour on a regular key).
7. **Budget guard:** `DAILY_SPEND_CAP_USD` env; registry refuses new paid calls once today's estimated spend exceeds it (serve cached/degraded results instead).
8. Never custody user keys. Staking UI is testnet-only, behind a feature flag, signed in the user's extension.
9. "Not financial advice" on every report page, share card and Telegram message. Never say "buy", "sell", "guaranteed".
10. Small typed modules, tests for pure logic, fixtures (no live API calls in CI). Conventional commits.

## End-of-session protocol (MANDATORY, every session)
1. Run `pnpm -r lint && pnpm -r typecheck && pnpm -r test` (and `pytest` in services/chain when touched). Fix failures.
2. Update `progress.md`: tick the session's checklist, set status ✅/🟡/❌, add date, commit hash, notes, blockers, and any follow-ups moved to a later session. Update the subnet-integration tracker and cost tracker if they changed.
3. Add a dated entry to `docs/CHANGELOG.md` (evidence of hackathon-period work).
4. Commit with the message given in the session prompt; push.
5. Print a 5-line summary: done / not done / next session / risks / spend so far.
