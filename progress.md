# AlphaBrief — Progress Tracker

> Claude: read this after CLAUDE.md at the start of every session; update it at the end of every session (see "End-of-session protocol" in CLAUDE.md).
> Status legend: ⬜ not started · 🔄 in progress · ✅ done · 🟡 done with gaps (see notes) · ❌ blocked

**Track:** Build with Bittensor Subnets · **Hackathon deadline:** Jan 12, 2027 (time TBC) · **Internal v1:** Dec 19 · **Final update:** Jan 9–10
**Live URL:** _tbd_ · **Repo:** https://github.com/Sirhid24k/alphabrief · **Demo video:** _tbd_ · **Pitch deck:** _tbd_ · **HackQuest page:** _tbd_

---

## Session log
| # | Date | Session | Keys & credits needed | Status | Commit | Notes / blockers |
|---|---|---|---|---|---|---|
| 00 | Dec 2 | Day 0 — accounts & keys (manual, see START-HERE.md) | All (create accounts; top up later) | 🔄 | – | In place and used: GitHub (`Sirhid24k`), Supabase (URL, publishable and secret keys), Taostats (Free plan), `CRON_SECRET`. Still empty in `apps/web/.env.local` on Dec 10: Chutes, Desearch, Macrocosmos, Hippius, Telegram. Session 05 needs the Chutes key. |
| 01 | Dec 2 (planned Dec 3) | Scaffold, CI, disclosure | GitHub | ✅ | `6c14ba1` | All 8 tasks done; pushed to the public repo; CI green (web + chain). See "Session 01 notes". |
| 02 | Dec 10 (planned Dec 4) | Supabase schema + Taostats ingestion | Supabase, Taostats | ✅ | `559d9c4` | All 5 tasks done and both acceptance checks met on the hosted database: 137 subnets with snapshots, 30 days of history for each of the top 20. CI green. See "Session 02 notes". |
| 03 | Dec 5 | FastAPI chain service (bittensor SDK, Finney read-only) | none | ⬜ | | |
| 04 | Dec 6 | Subnet explorer UI + metrics | – | ⬜ | | |
| 05 | Dec 7 | **SN64 Chutes** LLM layer + subnet registry | Chutes ($10) | ⬜ | | |
| 06 | Dec 8 | **SN22 Desearch** evidence layer + GitHub activity | Desearch ($5 free) | ⬜ | | |
| 07 | Dec 9 | **SN13 Data Universe** social momentum | Macrocosmos ($5 free) | ⬜ | | |
| 08 | Dec 10 | **SN75 Hippius** receipts archive | Hippius (~$5) | ⬜ | | |
| 09 | Dec 11 | Due-diligence agent + traction score | – | ⬜ | | |
| 10 | Dec 12 | Report UI: streaming, receipts panel, share/OG | – | ⬜ | | |
| 11 | Dec 13 | Compare + Ask | – | ⬜ | | |
| 12 | Dec 14 | Auth, watchlists, Telegram alerts | Telegram bot token | ⬜ | | |
| 13 | Dec 15 | /stats, /advantage, testnet stake (stretch), SN1 Apex (stretch) | test TAO (free) | ⬜ | | |
| 14 | Dec 16 | Evals, degradation, security, budget guard | – | ⬜ | | |
| 15 | Dec 17 | README, docs, production deploy | Vercel, Render | ⬜ | | |
| 16 | Dec 18 | Demo video script + GTM pitch deck | – | ⬜ | | |
| 17 | Dec 19 | HackQuest submission + launch | – | ⬜ | | |
| – | Dec 20 → Jan 8 | Growth loop (daily: 1 fix, 1 public brief, refresh stats) | top-ups if needed | ⬜ | | |
| 18 | Jan 9 | Final refresh + resubmit | – | ⬜ | | |

---

## Subnet integration tracker (bonus: 2→+3, 3→+6, 4→+8, 5→+10)
| Subnet | Client module | Used in report flow | Visible in UI (Receipts panel) | Degrades gracefully | In demo video | In README table | Counts? |
|---|---|---|---|---|---|---|---|
| SN64 Chutes | ⬜ `lib/subnets/chutes.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN22 Desearch | ⬜ `lib/subnets/desearch.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN13 Data Universe | ⬜ `lib/subnets/sn13.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN75 Hippius | ⬜ `lib/subnets/hippius.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN1 Apex (stretch) | ⬜ `lib/subnets/apex.ts` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |

**Current distinct subnets shipped:** 0 → bonus +0 (Session 01 only added stubs that throw `NotImplementedError`; a stub is not an integration)

---

## Submission requirements tracker
| Requirement | Session | Status | Link / location |
|---|---|---|---|
| Public GitHub repo (MIT) | 01 | ✅ | https://github.com/Sirhid24k/alphabrief (public, MIT `LICENSE`) |
| DISCLOSURE.md + dated CHANGELOG | 01 → every session | ✅ | `DISCLOSURE.md`, `docs/CHANGELOG.md` (first entry 2026-12-02) |
| Setup instructions (README quickstart) | 15 | ⬜ | |
| Technical documentation (architecture, integrations, scoring) | 15 | ⬜ | |
| Working prototype (live URL) | 15 | ⬜ | |
| Demo video / walkthrough | 16 | ⬜ | |
| Pitch deck / GTM summary (PDF) | 16 | ⬜ | |
| HackQuest project description + form | 17 | ⬜ | |
| Community-vote launch posts | 17 → Jan 9 | ⬜ | |
| Final refresh of stats/video | 18 | ⬜ | |

---

## Track 3 self-assessment (update after sessions 10, 14, 17, 18)
| Criterion | Weight | Evidence so far | Self-score |
|---|---|---|---|
| Product relevance & utility | 20 | | /20 |
| Effective use of subnets | 20 | | /20 |
| Creativity & innovation | 15 | | /15 |
| Technical execution & reliability | 15 | | /15 |
| Design & UX | 10 | | /10 |
| Competitive advantage | 10 | | /10 |
| Growth & commercialization | 10 | | /10 |
| Bonus (subnets) | +10 | | /10 |
| **Total** | 110 | | **/110** |

---

## Cost tracker (USD)
| Date | Provider | Amount | Purpose | Running total |
|---|---|---|---|---|
| Dec 2 | – | 0 | Session 01: no paid calls, no credits bought | 0 |
| Dec 10 | Taostats, Supabase | 0 | Session 02: both on their free plans. About 200 Taostats requests used (verification, two ingests, one full backfill) of the 10,000 a month allowed. | 0 |

## Usage tracker (for /stats, pitch and community vote)
| Date | Briefs generated | Unique users | Watchlists | Telegram subs | Notes |
|---|---|---|---|---|---|
| | | | | | |

## Open decisions / follow-ups
- [ ] **Overdue:** confirm deadline time, edit-after-submit, community-vote timing on HackQuest (was due before Dec 10)
- [ ] **Schedule:** Session 02 ran on Dec 10, six days after its planned date. Sessions 03 to 17 no longer fit one a day before the Dec 19 internal target; decide which to merge or move past Dec 19.
- [ ] Until Session 15 deploys the daily cron, run `pnpm ingest` by hand once a day (4 Taostats requests, about 15 seconds) so the history has no gap after Dec 10.
- [ ] Decide on SN1 Apex 5th integration (Session 13) — only if it does a distinct job
- [ ] Sirhid: confirm Day 0 accounts and keys (row 00), then set it ✅
- [ ] Session 04: port the rest of the design system's motion as React components when a page first needs them (count-up, sequence demos, hash scramble, meter, magnetic buttons, arrow-key tabs, toast, nav sheet and mega menu). Their CSS is already in `apps/web/src/styles/components.css`.
- [ ] Session 04: build the header nav once real destinations exist; add the one primary action to the header.
- [ ] Session 04: the explorer needs "latest snapshot per subnet". PostgREST cannot express `distinct on`, so add a view or function for it in migration `0002`. Charts must filter `taken_at >= subnets.registered_at` (a netuid can be reused by another team).
- [ ] Session 04 or 09: fill `subnets.category`. Taostats has no categories (`tags` is always null); the ingest leaves the column alone.
- [ ] Session 05: `usage_events` and the public views `usage_daily` / `usage_by_subnet` exist; `registry.track()` only has to insert.
- [ ] Sessions 06 to 12: the stub tables (`evidence`, `social_signals`, `receipts`, `watchlists`, `alerts`, `rate_limits`) have row level security on and **no** policies, so only the service role can use them. Each session adds its columns and policies in its own migration.
- [ ] Session 14: the layout has two inline scripts (the `js` class, next-themes). A CSP needs a nonce or hashes for them.
- [ ] Session 15: set `metadataBase` in `apps/web/src/app/layout.tsx` once the production URL is known.
- [ ] Session 15: set the Vercel project's Root Directory to `apps/web` (that is where `vercel.json` and its daily cron live), and add `CRON_SECRET`, `TAOSTATS_API_KEY` and the three Supabase variables to Vercel. On the Hobby plan the cron fires at some minute of the 00:00 UTC hour.

## Session 01 notes (Dec 2)
**Verified locally:** `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r test` (16 tests) and `pnpm build` pass; `ruff check` and `pytest` (1 test) pass in `services/chain`; `uvicorn app.main:app` answers `GET /health` with `{"ok": true}`. Layout checked in a real browser at 390 × 844, 768 × 1024, 1440 × 900 and at 960 / 961, in light and dark; no horizontal scroll at any size.

**CI:** green on `95a39f2`, both jobs: https://github.com/Sirhid24k/alphabrief/actions/runs/46933266397. GitHub started no run for `6c14ba1`, the push that created the repo; `95a39f2` is the same code plus a tracker edit, so that run covers the whole scaffold.

**Versions installed (checked on Dec 2):** Next.js 15.5.29 (pinned to 15 per CLAUDE.md; 16.5 is now `latest` on npm), React 19.1, Tailwind CSS 4, shadcn CLI 4.23 on Base UI (`base-nova` style), zod 4, Vitest 5, pnpm 12.4, Node 22, Python 3.12, FastAPI 0.165. The Supabase CLI now writes `supabase/config.jsonc`, not `config.toml`.

**Design system (`/product-designer` skill), where things live:**
- Tokens `apps/web/src/styles/tokens.css`, element rules `styles/base.css`, component classes `styles/components.css`, Tailwind and shadcn mapping `src/app/globals.css`.
- `--signal` (green) means **verified** and nothing else. `--cat-1..4` are the four subnets in registry order (Chutes, Desearch, Data Universe, Hippius), used only as dots and data lanes.
- shadcn names that differ from the tokens: `bg-muted` / `bg-accent` are surfaces (`--bg-2`), `text-muted-foreground` is the token `--muted`, `bg-primary` is the token `--accent`.
- `rounded-sm … rounded-3xl` map to the container scale 12 / 14 / 18 / 20 / 24 / 28. Breakpoints `tab:` (601px) and `desk:` (961px) match the system's two layout lines.

**Where the skill won over the prompt (tie-break rule):**
- "Dark-mode-first" became the skill's switch: dark is the base theme, a light OS gets the light theme, and the header toggle forces either.
- The footer line "Not financial advice · Built on Bittensor: Chutes SN64 · …" is split across the footer: the four subnets sit under a "Built on Bittensor" label with their roles, and the legal line carries "Not financial advice". All the required words are there.

**Named exceptions to the skill:** the footer wordmark is capped at 262px, not 270px ("AlphaBrief" overhangs the column by 15px at 270); the footer subnet grid runs 4 across, then 2 × 2, not 5 then 3.

**Other decisions:**
- `DISCLOSURE.md` says the project started **Dec 2, 2026**, the real date of the first commit, not the Dec 3 in the session prompt.
- Local branch renamed `master` → `main` (no commits existed) to match GitHub's default and the CI trigger.
- `.gitignore` keeps the private planning files ignored, as Sirhid asked, and now also ignores `.env*` (except `.env.example`), build output, virtualenvs and `.claude/`.
- `SUBNETS` in `registry.ts` has `key, name, netuid, role, job`. `docsUrl` is left for Session 05, which verifies each URL first.
- Tests use `httpx2` in the chain service: Starlette deprecated `httpx` for its test client.

## Session 02 notes (Dec 10)
**Verified locally:** `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r test` (152 tests, 136 new) and `pnpm build` pass.

**CI:** green on `559d9c4`: https://github.com/Sirhid24k/alphabrief/actions/runs/48442727711

**Acceptance, checked on the hosted Supabase project on Dec 10:**
- Migration: `0001_init.sql` was run in the dashboard SQL Editor (Sirhid signed in, Claude ran it; the editor content matched the file by SHA-256). The API keys cannot run DDL, so later migrations need the same step or a linked Supabase CLI.
- Access rules, read through the public key: `subnets`, `snapshots`, `reports`, `usage_daily` and `usage_by_subnet` answer 200. `usage_events` and the six other stub tables answer "permission denied", and so does an insert into `subnets`. This matches `apps/web/test/migration.test.ts`, which proves the same rules on an in-memory Postgres.
- `pnpm ingest`: 137 subnets and 137 snapshots in 13.6 s. 132 subnets have a name, 124 a GitHub link, 15 an X handle. The emission shares of all subnets sum to 1.000000000.
- `/api/cron/ingest` on the dev server: 401 with no token or a wrong one; GET with the right token answered 200 with 137 subnets in 7.1 s.
- `pnpm backfill` (30 days, every subnet): 3,860 daily rows in 33.6 minutes, 166 Taostats requests, exit 0. Every backfilled row has an emission share. Each of the top 20 subnets by market cap has 30 days (Nov 10 to Dec 9). 121 subnets have the full 30 days; the other 16 were registered inside the window and start at their registration (SN136, registered Dec 9, has none yet).
- Emission cross-check from the backfill: on every one of the 30 days the subnet emissions add up to 1.000000 of the chain's block emission, so the share formula holds over history, not only today.
- The table now holds 4,134 snapshots: 3,860 backfilled and 274 from two ingest runs.

**Worth knowing for the product:** 16 of 137 netuids were registered in the last 30 days, several of them reused slots (SN7, SN26, SN35, SN47, SN57). Subnet turnover is high, so "how old is this subnet, and is this history even its own" belongs in every brief.

**Taostats, as verified on Dec 10 (details in `docs/integrations.md`):**
- The API moved to `https://api.taostats.io/v1/...`; the old `/api/.../v1` paths are retired. Auth is `Authorization: <key>` with no `Bearer`.
- Free plan: 5 requests a minute, 10,000 a month, no rate-limit headers. The daily ingest uses 4. A full 30-day backfill used 166 and took 33.6 minutes; `--skip-emission` cuts it to about 27 requests and 5 minutes.
- 137 subnets are live (netuid 0 to 136), Root included as netuid 0.
- Amounts are RAO in strings. We convert with string arithmetic and store exact decimals.

**What each snapshot column means:**
- `emission_share`: (pool injection + chain buy of the subnet's alpha) ÷ TAO emitted to all subnets in that block. Checked live: the sum over all subnets is the chain's 0.5 TAO per block.
- `net_flow_tao_24h`: TAO bought minus TAO sold through the subnet pool in 24 hours. Negative means TAO left.
- `validators` / `miners`: neurons with non-zero dividends / non-zero incentive, not registered slots. SN64 has 256 registered neurons, 14 validators and 15 miners by this measure.
- Backfilled rows have no net flow and no validator or miner counts: Taostats serves no daily history for those.

**Where this differs from the session prompt, and why:**
- The route answers GET as well as POST. Vercel Cron calls with GET; POST alone would never run.
- `vercel.json` is at `apps/web/vercel.json`, because the Next.js app is the Vercel project root in this monorepo.
- `scripts/ingest.ts` and `scripts/backfill.ts` are thin command-line wrappers. The logic is in `apps/web/src/lib/data/` so it is linted, type-checked and tested. Run them with `pnpm ingest` and `pnpm backfill`.
- `snapshots (netuid, taken_at desc)` is a **unique** index, so re-running the ingest or backfill updates rows instead of duplicating them.
- The stub tables got a first set of columns, and `reports` got `is_public` (default false) because the "public ones" policy needs it.
- Added `usage_daily` and `usage_by_subnet` as the aggregate views over `usage_events`. They run with the owner's rights on purpose; Supabase's linter will flag them as "security definer views", which is the intent here.

**Other decisions:**
- No Taostats SDK: plain `fetch` against the documented v1 API, validated with zod.
- `apps/web/tsconfig.json` target is now ES2020 (BigInt literals). Next.js does not use this setting to compile, so the shipped code is unchanged.
- `pnpm-workspace.yaml` sets `allowBuilds: esbuild: false`. tsx pulls in esbuild, pnpm 12 wants a decision on its install script, and esbuild runs without it.
- New packages: `@supabase/supabase-js` 2.120, and for development `tsx` 4.23 and `@electric-sql/pglite` 0.6 (in-memory Postgres for the migration test).
- Fixtures are real recordings of all 137 subnets, with two edits: `seven_day_prices` cut to 2 points, and the 87 contact emails replaced with a placeholder.
- `scripts/generate-secret.mjs` (already in the working tree, used to make `CRON_SECRET`) is committed with this session.
