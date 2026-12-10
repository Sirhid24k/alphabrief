# AlphaBrief — Progress Tracker

> Claude: read this after CLAUDE.md at the start of every session; update it at the end of every session (see "End-of-session protocol" in CLAUDE.md).
> Status legend: ⬜ not started · 🔄 in progress · ✅ done · 🟡 done with gaps (see notes) · ❌ blocked

**Track:** Build with Bittensor Subnets · **Hackathon deadline:** Jan 12, 2027 (time TBC) · **Internal v1:** Dec 19 · **Final update:** Jan 9–10
**Live URL:** _tbd_ (web) · **Chain service:** https://alphabrief-chain.onrender.com · **Repo:** https://github.com/Sirhid24k/alphabrief · **Demo video:** _tbd_ · **Pitch deck:** _tbd_ · **HackQuest page:** _tbd_

---

## Session log
| # | Date | Session | Keys & credits needed | Status | Commit | Notes / blockers |
|---|---|---|---|---|---|---|
| 00 | Dec 2 | Day 0 — accounts & keys (manual, see START-HERE.md) | All (create accounts; top up later) | 🔄 | – | In place and used: GitHub (`Sirhid24k`), Supabase (URL, publishable and secret keys), Taostats (Free plan), `CRON_SECRET`. Still empty in `apps/web/.env.local` on Dec 10: Chutes, Desearch, Macrocosmos, Hippius, Telegram. Session 05 needs the Chutes key. |
| 01 | Dec 2 (planned Dec 3) | Scaffold, CI, disclosure | GitHub | ✅ | `6c14ba1` | All 8 tasks done; pushed to the public repo; CI green (web + chain). See "Session 01 notes". |
| 02 | Dec 10 (planned Dec 4) | Supabase schema + Taostats ingestion | Supabase, Taostats | ✅ | `559d9c4` | All 5 tasks done and both acceptance checks met on the hosted database: 137 subnets with snapshots, 30 days of history for each of the top 20. CI green. See "Session 02 notes". |
| 03 | Dec 10 (planned Dec 5) | FastAPI chain service (bittensor SDK, Finney read-only) | Render (free) | ✅ | `a05d540` | All 6 tasks done. Deployed at https://alphabrief-chain.onrender.com; `/subnets/64/summary` returns real Finney data and matches Taostats. CI green. See "Session 03 notes". |
| 04 | Dec 10 (planned Dec 6) | Subnet explorer UI + metrics | – | ✅ | `fd89770`, `67cb4cf` | All 5 tasks built and checked in a browser on live data. All three acceptance checks met: `/subnet/64` renders charts and the cross-check card; metrics tests pass; Lighthouse performance on `/` is 87 to 96 over ten runs (median 93) after a performance pass. The first build scored 78 and 80. See "Session 04 notes". |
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
| Dec 10 | Finney public RPC, Render | 0 | Session 03: chain reads need no key and cost nothing; `render.yaml` uses Render's free plan. About 12 more Taostats requests for live cross-checks. | 0 |
| Dec 10 | Supabase, Render | 0 | Session 04: the explorer reads Supabase (free plan) and the deployed chain service (free plan). No Taostats request and no paid call. | 0 |

## Usage tracker (for /stats, pitch and community vote)
| Date | Briefs generated | Unique users | Watchlists | Telegram subs | Notes |
|---|---|---|---|---|---|
| | | | | | |

## Open decisions / follow-ups
- [ ] **Overdue:** confirm deadline time, edit-after-submit, community-vote timing on HackQuest (was due before Dec 10)
- [ ] **Schedule:** Sessions 02 and 03 both ran on Dec 10, so the plan is five days behind (Session 04 was due Dec 6). Sessions 04 to 17 no longer fit one a day before the Dec 19 internal target; decide which to merge or move past Dec 19.
- [ ] Until Session 15 deploys the daily cron, run `pnpm ingest` by hand once a day (4 Taostats requests, about 15 seconds) so the history has no gap after Dec 10. It matters more since Session 04: the net flow chart gains one bar per daily ingest, and the "net outflow 3 days running" flag needs three days in a row.
- [ ] Decide on SN1 Apex 5th integration (Session 13) — only if it does a distinct job
- [ ] Sirhid: confirm Day 0 accounts and keys (row 00), then set it ✅
- [x] Session 04: Lighthouse on `/` run on Dec 10 once Sirhid allowed the command: 78 and 80 on the first build, 87 to 96 (median 93) after the performance pass. See "Session 04 notes".
- [ ] Session 15 (deploy): measure `/` on the deployed URL with PageSpeed Insights and record it. The Session 04 numbers come from a 2-core laptop serving the build to itself, and its slowest runs (87) sit two points above the 85 line. If the deployed score is lower, the next things to cut are in "Performance pass".
- [x] Session 04: motion ported as React components: count-up (`motion/count-up.tsx`), numbered steps (`motion/steps.tsx`), arrow-key tabs (chart card), nav sheet (header).
- [ ] Session 10: port the remaining motion when the report page needs it: sequence demos, hash scramble, meter, magnetic buttons, toast, mega menu. Their CSS is already in `apps/web/src/styles/components.css`.
- [x] Session 04: header nav built (Explorer, How it works, and the full-screen sheet below 961px).
- [ ] Session 10: wire the "Generate brief" button on `/subnet/[netuid]` (it is disabled and says briefs are not live), and add it to the header as the one primary action. The header has no primary until then, so no view has two.
- [x] Session 04: "latest snapshot per subnet" solved without migration `0002`. The explorer needs the value 7 days back and the days between as well, so it reads one 9-day window in pages of 1,000 (`lib/data/queries.ts`). Every series drops snapshots older than `registered_at`.
- [ ] Session 09: classify each subnet with evidence and write `subnets.category`. Until then the explorer matches a category from the subnet's own on-chain description by keyword (`lib/data/categories.ts`); a stored category wins over the match. 105 of 137 subnets get one today.
- [x] Session 04: the chain cross-check is on the subnet page, loaded after the page through `GET /api/subnets/{netuid}/chain`.
- [ ] Session 14: `GET /api/subnets/{netuid}/chain` is public and each uncached call makes one chain read. It validates the netuid and good answers are cached for 5 minutes, but it has no rate limit yet.
- [ ] Session 15: on Vercel, check the cross-check route's limits: it sets `maxDuration = 15` and cuts the chain read off at 8 s.
- [ ] Later: below 961px the nav sheet needs JavaScript. With scripts off the only way to "How it works" on a phone is the footer link.
- [ ] Session 09: the brief should use `miner_coldkeys` against `miners` (one operator behind many miners) and `top10_validator_stake_share` as risk inputs.
- [ ] Session 15: add `CHAIN_SERVICE_URL=https://alphabrief-chain.onrender.com` to the Vercel project. It is set in `apps/web/.env.local` only.
- [ ] Session 15 (or sooner): Render got the repo by its public URL, so it does **not** redeploy on push. After a change under `services/chain`, open the service in Render and choose Manual Deploy, or connect the GitHub account in Render so `autoDeployTrigger: checksPass` in `render.yaml` takes effect.
- [ ] Session 14: the chain service is public and unauthenticated. It is read-only and cached, and it validates the netuid, but it has no rate limit of its own yet.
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

## Session 03 notes (Dec 10)
**Verified locally:** `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r test` (182 web tests, 30 new) pass. In `services/chain`: `ruff check` clean; `pytest` 86 passed and 1 skipped on Windows, 92 passed under WSL where the SDK is installed.

**CI:** green on `a05d540`, including the Docker image build and the SDK contract tests on Linux: https://github.com/Sirhid24k/alphabrief/actions/runs/48455236980

**Deployed (acceptance):** https://alphabrief-chain.onrender.com, Render free plan, Docker, Frankfurt, created from `render.yaml` in Sirhid's Render workspace (Sirhid signed in, Claude created the Blueprint). First build and deploy took 44 s. Checked from this machine: `/health` answers with the head block, `/subnets` lists 137 subnets, `/subnets/64/summary` returns the live figures in about 1 s (0.8 s cached), an unknown netuid answers 404. `pnpm crosscheck` against the deployed URL: SN64 and SN75 match Taostats on validators, miners and owner.
- Cold start: Render states a free instance sleeps after 15 idle minutes and that waking "can delay requests by 50 seconds or more". Not measured here. The web client times out at 10 s and reports the cross-check as unavailable in that case.
- The repo was given to Render as a public URL, with no GitHub connection, so nothing was granted on the GitHub account. The cost is no automatic redeploy (see follow-ups).
- `CHAIN_SERVICE_URL` is set in `apps/web/.env.local`.

**Worth knowing for the product:** the chain read already surfaces things Taostats does not. On SN75 Hippius, 64 miners earn incentive but the incentive HHI is 0.996, so one hotkey takes almost all of it. On SN64 Chutes the top 10 validators hold 98.9% of validator stake weight.

**Live on Finney (Dec 10, block 9,688,6xx), service run under WSL:**
- `GET /subnets/64/summary`: 256 neurons, 14 validators, 15 miners, owner `5FRYKhbm…`, top 10 validators hold 98.9% of validator stake weight, stake HHI 0.222, incentive HHI 0.100.
- `GET /subnets`: 137 subnets. `GET /health`: head block. Unknown netuid: 404. Bad netuid: 422. Unreachable endpoint: 503 with the reason (tested with a dead address).
- `pnpm crosscheck`: Taostats and the chain agree exactly on SN64 (14 / 15 / same owner) and SN13 (8 / 242 / same owner).
- Timings: first connection about 9 s, then subnet list 2 s, one metagraph 0.7 s, a cached answer under 5 ms.

**The bittensor SDK today (details in `docs/integrations.md`):**
- Latest is `bittensor` 11.3.8, a rewrite: `bittensor.Client` (async) with read namespaces. None of the older `bt.subtensor()` / `bt.metagraph()` code applies.
- It cannot be installed on Windows: its native core `bittensor-core` ships Linux and macOS wheels only, and a source build needs the MSVC toolchain. The service therefore runs in Docker or WSL. Unit tests use recorded chain data and run on Windows.
- WSL here has Python 3.12 but no pip and no passwordless sudo. Working setup: uv on Windows installs the Linux wheels into `services/chain/.linux-site` (gitignored), and WSL's Python runs them. `services/chain/dev-wsl.sh` documents and wraps this. The launch config `chain` in `.claude/launch.json` starts it on port 8001.

**What the numbers mean:**
- `validators` = neurons with dividends above zero, `miners` = neurons with incentive above zero. These are the same rules Taostats uses, which is why the two can be compared directly. `validator_permits` (22 on SN64) is a different, larger number.
- `total_stake_tao` = alpha staked to the subnet's hotkeys × spot price. Root TAO is reported separately and not added, because the same root TAO backs a validator on every subnet.
- Concentration is measured on stake weight across validator-permit holders, and on incentive across hotkeys and across coldkeys. A figure is null, not zero, when there is nothing to measure.

**Where this differs from the session prompt, and why:**
- `/health` always answers HTTP 200 while the process runs; `ok` turns false with a reason when the chain is unreachable. A 503 there would make the host restart a healthy process over an RPC hiccup. The data endpoints do answer 503.
- `/subnets` rows also carry `neurons`; the summary also carries `name`, `network`, `tempo`, `neurons`, `validator_permits`, `miner_coldkeys`, `alpha_stake`, `root_tao_stake`, `alpha_price_tao`, `owner_hotkey` and `hhi_incentive_by_coldkey`.
- `crossCheck` checks miners and the owner as well as validators, allows counts to differ by 1 (the sources read different blocks), and adds an `overall` status.
- Added `pnpm crosscheck <netuid>` to run the comparison by hand.
- CI now also builds the Docker image and checks the container answers.

**Other decisions:**
- Read-only is tested, not only promised: `tests/test_read_only.py` parses the service source and fails on any SDK call outside the six reads, any plan / sign / submit method, or any identifier that mentions a wallet or key.
- `tests/test_sdk_contract.py` checks the installed SDK still has the calls and fields the adapter uses, so an SDK change is caught in CI and not in production.
- A custom RPC endpoint is shown as scheme and host only, so a key in its path can never appear in a response or log.
- The web client never throws: it returns `ok`, `not_found` or `unavailable` with a reason. Good answers are cached for 5 minutes; failures are not cached.

## Session 04 notes (Dec 10)
**Verified locally:** `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r test` (423 web tests, 241 new in this session) and `pnpm build` pass. `services/chain` was not touched.

**CI:** green on `fd89770`, both jobs: https://github.com/Sirhid24k/alphabrief/actions/runs/48466340878. Green on `67cb4cf` (the performance pass), both jobs: https://github.com/Sirhid24k/alphabrief/actions/runs/48489385358

**Acceptance:**
- `/subnet/64` renders the 30-day chart and the Chain cross-check card. Checked in a browser against the hosted database and the deployed chain service, in the dev server and in a production build: Taostats and the chain agree on SN64 (14 validators, 15 miners, same owner); top 10 validators hold 98.9% of stake weight.
- Metrics tests pass: `lib/metrics.test.ts` covers `pctChange()`, `trend()` and `flags()`.
- **Lighthouse ≥85 on `/`: met, after a performance pass.** The first build (`fd89770`) scored 78 and 80. After the pass, ten runs gave 87, 87, 87, 87, 93, 93, 94, 95, 96, 96: median 93, and the last five, on the committed build, were 94, 96, 87, 87, 87. First and largest paint at 0.9 to 1.1 s, blocking time 220 to 525 ms (it was 861 and 1,020 ms), layout shift 0.003 or less. The desktop preset scored 100 in one run.
  - How it was measured: Lighthouse 13.8, performance category, default mobile settings (simulated slow 4G, 4× CPU slowdown), headless Chrome 158, against `next start` on the development laptop (i5-7300U, 2 cores, 8 GB). The session's permission check first refused the command; it was run once Sirhid said to.
  - How to read it: on this laptop a run swings by several points, and the first run after a build or a server start is low. The range is the result, not any one run. Session 15 re-measures on the deployed URL.
  - First-load JavaScript is 124 kB for `/` and 125 kB for a subnet page; Recharts is a separate chunk loaded only on subnet pages.

**Performance pass (Dec 10, commit `67cb4cf`):**
Lighthouse on the first build showed a fast first paint (1.0 s) followed by about a second of blocked main thread. A trace of the run showed where it went, and four things changed.
- **The table renders 30 rows first.** All 137 were in the HTML, laid out and hydrated before anyone had scrolled. Now the first 30 rows of the current sort, filter and search are rendered; the rest are added when the end of the list comes within 800 px of the screen, or on "Show all 137 subnets". Search, sorting and filters still work over every subnet. Once the rest have been asked for they stay for the visit, so opening a subnet and going back returns to the same row. Tabbing past row 30 carries focus on to row 31. The page's HTML went from 218 kB to 143 kB, and from about 2,770 elements to about 780. (`lib/data/table-window.ts`, `components/explorer/subnet-table.tsx`)
- **A fault in the first build, found on the way: with JavaScript off the table did not appear at all.** The `<Suspense>` boundary around it, added to spread out hydration, made React move the table out of the page's HTML into a hidden block that an inline script puts back. React does this to any boundary over about 12 kB, even on a static page. The boundary is gone and the table is back in the HTML. These notes said the page reads without JavaScript; for the table in `fd89770` that was wrong, and it was not checked after the boundary went in. Without script the table now shows its 30 rows and the other 107 subnets follow as plain links.
- **Subnet symbols are no longer in the table rows.** Each is a letter from a different alphabet (Hebrew, Georgian, Armenian and more), so a first-time visitor's browser looked up a fallback font for every one before it could lay the rows out: about 45 ms of layout on a cold load, measured with and without them. The symbol is still on the subnet's own page.
- **The hero's count-up writes to the page directly.** It set React state on every frame for each of the four figures and built a number formatter each time: about 110 ms of script over its 1.4 s run. It now writes the text itself, only when the text changes, with one formatter. (`lib/count-up.ts`, `components/motion/count-up.tsx`)

Two things learned that later sessions should keep in mind:
- `content-visibility: auto` no longer hides layout work from a Lighthouse run. About a second after load, Chrome 158 runs a pass of its own over the page's content that lays out every row the rule had skipped. With 137 rows that was one 200 ms task. The rule stays (it still keeps the font swap cheap), but the row count is what had to come down.
- What is left of the blocking time is mostly React and Next.js starting up and the first layout in a cold browser. If the deployed score needs more, the candidates are: fewer than 30 first rows, and trimming the row data sent for hydration (it still carries all 137 rows, about 70 kB, because search and sort need them).

**What was built:**
- `/`: hero with the search, four live figures, category filter pills and a sortable table over all 137 subnets. The table renders its first 30 rows and adds the rest as the visitor scrolls near the end (see "Performance pass"). Static, rebuilt at most every 10 minutes.
- `/subnet/[netuid]`: name, description, links and flags; eight metric cards; a chart card with tabs (emission share, alpha price, TAO in pool) and a net flow card; the Chain cross-check card; a disabled "Generate brief" button. Built on first visit, then cached for 10 minutes.
- `/how-it-works`: a stub with the four steps and the four subnets, each marked "planned for the brief, not wired in yet". The footer badges link to each subnet's card.
- `GET /api/subnets/{netuid}/chain`: the stored Taostats counts beside a fresh chain read, the verdict, and the concentration flags.
- States: 404 for an unknown or malformed netuid, an error page, a notice when the database cannot be read (the page still renders; the cross-check card still works because it reads the chain directly), a notice and automatic re-checks while the chain service wakes, empty states for no data and no search match.

**Worth knowing for the product (Dec 10 data):**
- Emission is concentrated and moving: the top 10 subnets take 51.4% of it, 22 subnets receive none, and the median subnet lost 29% of its emission share in 7 days while a handful gained (SN110 went from 0 to 3.3%).
- 87 of 137 pools had more TAO sold than bought in the last 24 hours.
- The chain read flags what Taostats does not show: on SN75 Hippius the incentive HHI is 0.996 and the stake HHI 0.291, both past the 0.25 line.

**Decisions on the flags:**
- `flags()` raises: emission share down 20% or more in 7 days; net outflow 3 days running; stake or incentive HHI above 0.25; registered in the last 30 days.
- The emission flag has a floor: the share 7 days ago must be at least 0.1% of all emission. Without it 58 subnets were flagged, most of them for a share that was already next to nothing (SN13: 0.0017% to 0.0010%). With it, 15 are.
- A change past +999% is written ">999%". The exact figure (one subnet showed +9,313,379%) only says the starting value was near zero.
- Flags are worded as facts. A test fails if one contains "buy", "sell", "guaranteed", "should" or "avoid".

**Net flow history is short, on purpose:** Taostats serves no daily history for net flow, so the chart has one bar per daily ingest, starting Dec 10. An estimate from pool depth was tried and rejected: on SN64 the change in pool TAO less the emission paid in gave about −222 TAO a day against a reported −1,518, so the two do not measure the same thing. The card says when its readings start and shows nothing it did not measure.

**Where the skill won over the prompt (tie-break rule):**
- Hero copy is two sentences, "Due diligence for Bittensor subnets." and "With receipts.", not one sentence with a dash.
- Changes are not coloured. Green is reserved for verified facts, so a rise and a fall are told apart by sign and arrow. A flag is a small red dot. The "Match" badge on the cross-check is green, because two independent sources agreeing is a verified state.
- The column the prompt calls "7d Δ" is headed "7d change": in the uppercase mono label the Δ read as a sort arrow.

**Named exceptions to the skill:**
- The table has no two-tone h2 of its own. It sits in the hero's section under a screen-reader heading, so its first rows are on the first screen at 1440 × 900. With its own section head it started at 1,026 px, below the fold.
- The subnet table stacks into compact rows at 760px, not the system's 640px: it has eight columns and runs out of room sooner. Between 761px and 1100px columns leave one at a time (sparkline and header units, then validators, then category) so the table never scrolls sideways.
- An h1 plays its entrance from CSS, not from script (`data-eager`): the same rise, without waiting for JavaScript.

**Viewports checked in a real browser:** 390 × 844, 768 × 1024, 1440 × 900, and 700, 761, 861, 960, 961, 1024, 1101, 1280 wide for the table. No horizontal page scroll at any of them; the nav flips at 960 / 961; gutter 16 / 20 and header 60 / 68 match the system's table; buttons 48px, filter pills and the sort select 40px, nav sheet rows 61px. Light and dark both checked. Keyboard: column headers sort with Enter and Space and report `aria-sort`; chart tabs move with the arrow keys; Escape closes the nav sheet and returns focus.

**Other decisions:**
- No `loading.tsx` at any route. With one, the cached HTML of a page is its skeleton, and the real content is swapped in by script: nothing to read with JavaScript off, and a later paint. Pages are complete HTML instead. Skeletons are where data really loads in the browser: the cross-check card and the charts. A clicked row dims and reports `aria-busy` while its page is built.
- Pages read the database with the publishable key (`lib/supabase/public.ts`), not the service role, so a bug in a read path cannot reach private rows.
- The cross-check compares a stored Taostats snapshot (up to a day old) with the chain now. When a count differs and the snapshot is more than 2 hours old, the card adds that time may explain part of it.
- Chart axes use round ticks over a range at least 10% of the data's average (`lib/chart-scale.ts`), so a series that moved 0.3% does not look like a swing. Sparklines use the same floor. Each chart has a "View as table" of the same values.
- Row links are plain anchors with a click handler, not `next/link` (137 of those would each prefetch). On phones off-screen rows use `content-visibility: auto`. The table is not inside a `<Suspense>` boundary (it was until the performance pass; see there for why it must not be).
- New package: `recharts` 3.11.3 (and its peer `react-is`).
- `.claude/launch.json` (local only, not in git) gained two entries: `web-prod` serves the production build on port 3100, and `web-offline` starts the dev server with unreachable database and chain URLs to show the degraded pages.

**Caution for the next browser check:** while the Browser pane is hidden, a page runs as a background page and animation frames do not fire. A page that streams content into a Suspense boundary then stays on its fallback and looks broken. Show the pane before judging a page.
