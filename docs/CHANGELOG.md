# Changelog

Dated record of work on AlphaBrief during the 2026 Bittensor Global Hackathon (Nov 27, 2026 to Jan 12, 2027). Newest first.

## 2026-12-10: Session 04, Lighthouse measured and the explorer's start-up work cut

Lighthouse was run on the explorer for the first time. The first build scored 78 and 80 against a target of 85, so the page was changed and measured again.

- **Result:** 87 to 96 over ten runs (median 93) on Lighthouse 13.8's default mobile settings, and 100 on the desktop preset. Time blocked after the first paint fell from about 1,000 ms to between 220 and 525 ms. The runs were on a 2-core laptop serving the build to itself, where a score swings by several points, so the range is the result; the deployed site is measured again later.
- **The table renders 30 rows first** and adds the rest as the visitor scrolls near the end of them, or on "Show all 137 subnets". Search, sorting and filters still cover every subnet, and going back from a subnet page returns to the same row. The page's HTML went from 218 kB to 143 kB.
- **Fixed: the table was missing with JavaScript off.** A `<Suspense>` boundary added in the first build made React park the table in a hidden block that needs script to appear. The boundary is removed. Without script the table shows its first 30 rows and the other 107 subnets follow as plain links.
- **Subnet symbols left the table rows.** Each is a letter from a different alphabet, and a first-time visitor's browser had to find a fallback font for every one. The symbol stays on the subnet's page.
- **The hero's count-up is cheaper:** it writes each frame's text straight to the page, only when the text changes, where it used to re-render through React on every frame.
- **Tests:** 19 new (423 in all), for the row window and the count-up's parsing and text.

## 2026-12-10: Session 04, subnet explorer and detail pages

The first pages a visitor can use: every subnet in one table, and a page per subnet with its history and a check against the chain.

- **Explorer (`/`):** search by netuid or name ("64", "SN64", "chutes"; Enter opens the best match), four live network figures, category filters, and a table of all 137 subnets: netuid, name, category, emission share, 7-day change with a sparkline, net flow over 24 hours, alpha market cap and validators. Every column sorts from the mouse or the keyboard. On a phone each subnet is a compact three-line row with a "Sort by" list. The page is static and rebuilt from the database at most every 10 minutes.
- **Subnet page (`/subnet/[netuid]`):** name, on-chain description, links, flags and eight metric cards; a 30-day chart with tabs for emission share, alpha price and TAO in pool; a net flow chart; and a disabled "Generate brief" button that says briefs are not live yet. Charts are Recharts, loaded only on this page, each with a table of the same values.
- **Chain cross-check card:** the validator count, miner count and owner that Taostats reported, beside the same three read from a Finney node by our chain service, with a Match or Mismatch badge, plus the concentration figures only the chain read gives (top-10 stake share and three Herfindahl indexes). It loads after the page through `GET /api/subnets/{netuid}/chain`, and re-checks by itself while the free-hosted chain service wakes. Checked live: Taostats and the chain agree on SN64, SN75 and SN122.
- **Metrics (`lib/metrics.ts`):** `pctChange()`, `trend()` and `flags()`. A flag states a measured fact: emission share down 20% or more in 7 days (ignored when the share was already under 0.1% of emission), net outflow 3 days running, a Herfindahl index above 0.25, or registered in the last 30 days. A test fails if a flag is ever worded as advice.
- **Categories:** Taostats has none, so the explorer matches one from each subnet's own on-chain description with a short, ordered list of keyword rules. 105 of 137 subnets get a category; the rest show none. A category stored by a later session takes precedence.
- **States:** a notice naming what is missing when the database or the chain service cannot be read (the rest of the page still renders), 404 for an unknown netuid, an error page, and empty states for no data and no search match.
- **How it works (`/how-it-works`):** a stub with the four steps of a brief and the four subnets, each marked as planned and not wired in yet. The footer's subnet badges link to it.
- **Header:** navigation with a full-screen sheet below 961px (scroll lock, Escape to close).
- **Honest gaps in the data, shown as such:** net flow has no history before the first daily ingest on Dec 10, so its chart has one bar per day from then and says so. Snapshots older than a subnet's registration are dropped everywhere, because a netuid can be reused by another team.
- **Tests:** 222 new web tests (404 in all), no network. `pnpm build` passes; first-load JavaScript is 124 kB for the explorer.
- **Not verified at the time of this entry:** the Lighthouse performance score for `/`. It was run later the same day; see the entry above.

## 2026-12-10: Session 03, read-only chain service with concentration metrics

Our own reads from the Bittensor chain, so a brief does not rest on a third-party indexer alone.

- **Chain service:** `services/chain` (FastAPI) reads Finney mainnet with the `bittensor` SDK 11.3, no wallet and no extrinsics. `GET /health`, `GET /subnets` and `GET /subnets/{netuid}/summary`. Answers are cached for 5 minutes, each chain call has a 20-second timeout, an unreachable chain gives HTTP 503 with the reason, and every request and chain call is logged as one JSON line.
- **Concentration metrics:** pure functions `hhi(values)` and `top_share(values, k)`. The summary reports the share of stake weight held by the top 10 validators, and Herfindahl indexes for stake and for incentive, the latter also grouped by coldkey so one operator behind many miners shows up.
- **Read-only, enforced by tests:** a test parses the service's source and fails if the SDK client is used for anything but six named reads, or if a wallet, key or submit method is referenced. Another checks the installed SDK still has the calls the service uses.
- **Verified on live Finney:** SN64 shows 256 neurons, 14 validators, 15 miners, and the top 10 validators holding 98.9% of validator stake weight.
- **Cross-check:** `apps/web/src/lib/data/chain.ts` is a typed client that never throws (`ok`, `not_found` or `unavailable` with a reason). `crossCheck(taostats, chain)` compares validators, miners and owner. Run live with `pnpm crosscheck`, Taostats and the chain agreed exactly on SN64 and SN13.
- **Deployed:** https://alphabrief-chain.onrender.com, on Render's free plan, built from `services/chain/Dockerfile` as described in `render.yaml`. `/subnets/64/summary` serves live Finney data, and the cross-check against the deployed URL matched Taostats on SN64 and SN75. The free instance sleeps when idle, so the first request after a pause is slow. CI now builds the image and checks the container answers.
- **Tests:** 92 Python tests and 30 new web tests (182 in all), on recorded chain data, so CI makes no network call.
- **Note:** the SDK has no Windows build. The service runs in Docker or WSL; the unit tests run anywhere.

## 2026-12-10: Session 02, Supabase schema and Taostats ingestion

A store of subnet metrics that every later feature reads from, refreshed daily.

- **Schema:** `supabase/migrations/0001_init.sql` creates `subnets` and `snapshots` (unique on `netuid, taken_at`, so a repeated run updates instead of duplicating), plus stub tables for later sessions: `reports`, `evidence`, `social_signals`, `receipts`, `watchlists`, `alerts`, `usage_events`, `rate_limits`. Row level security is on everywhere. The public can read `subnets`, `snapshots` and public `reports`; `usage_events` is reachable only through the aggregate views `usage_daily` and `usage_by_subnet`.
- **Taostats client:** `apps/web/src/lib/data/taostats.ts` on the new Taostats API v1 (the old `/api/.../v1` paths are retired). `listSubnets()`, `getSubnetLatest(netuid)` and `getSubnetHistory(netuid, days)`, with zod-validated responses, a 10-minute cache, retries with exponential backoff and a sliding-window limiter for the Free plan's 5 requests a minute. Amounts are converted from RAO with string arithmetic, so nothing is rounded. The raw Taostats rows are kept on every snapshot.
- **Emission share, verified on live data:** a subnet's TAO emission per block is its pool injection plus the chain's buy of its alpha, divided by the TAO emitted to all subnets. The sum over all 137 subnets came to 499,999,920 RAO, the chain's 0.5 TAO per block less rounding.
- **Ingest:** `GET` and `POST /api/cron/ingest`, guarded by `Authorization: Bearer $CRON_SECRET` with a constant-time check. `apps/web/vercel.json` schedules it daily at 00:15 UTC. `pnpm ingest` runs the same job by hand (`--dry-run` writes nothing). A daily run never erases a category or handle stored by a later session, and replaces the row whole when a netuid is registered again by another team.
- **Backfill:** `pnpm backfill` writes daily history per subnet: prices for every subnet first (up to 20 subnets per request), then emission share subnet by subnet, largest market cap first. It can be stopped and run again.
- **Tests:** 136 new tests (152 in all). Recorded Taostats responses for all 137 subnets live in `apps/web/test/fixtures/taostats/`, so CI makes no live call. `apps/web/test/migration.test.ts` applies the real migration to an in-memory Postgres (PGlite) and checks each access rule as the `anon`, `authenticated` and `service_role` roles.
- **Docs:** `docs/integrations.md` records the Taostats endpoints, units, limits, the column mapping and the request budget, plus notes on Supabase keys and Vercel Cron.
- **Live run, same day:** the migration is applied to the hosted Supabase project. The first ingest stored all 137 subnets with a snapshot each. The backfill added 3,860 daily rows in 33.6 minutes: each of the top 20 subnets by market cap has 30 days of price, market cap, pool depth and emission share, and on every day the subnet emissions add up to the chain's block emission. 16 of the 137 netuids were registered within those 30 days, so their history starts at registration.

## 2026-12-02: Session 01, scaffold, CI and disclosure

First commit. Nothing existed before today.

- **Monorepo:** pnpm workspace with `apps/web` (Next.js 15 App Router, TypeScript strict, Tailwind CSS 4, ESLint), `services/chain` (FastAPI, `GET /health`) and `supabase/` (CLI config, empty `migrations/`).
- **UI base:** shadcn/ui on Base UI. The "paper and ink" design system is ported into the styling layer: tokens, element rules and component classes in `apps/web/src/styles/`, mapped onto Tailwind and shadcn names in `globals.css`. Layout shell with the AlphaBrief header, a theme toggle, a placeholder home page and a footer that names the four subnets.
- **Subnet module stubs:** `apps/web/src/lib/subnets/{registry,chutes,desearch,sn13,hippius}.ts` with typed functions that throw `NotImplementedError` until their sessions fill them in. `SUBNETS` already lists SN64, SN22, SN13 and SN75 with their roles.
- **Env:** `apps/web/.env.example` and `services/chain/.env.example` list every variable. `.gitignore` excludes all `.env*` files except the examples.
- **CI:** GitHub Actions runs lint, typecheck and Vitest for the web app, and ruff and pytest for the chain service.
- **Hygiene:** `DISCLOSURE.md`, MIT `LICENSE`, placeholder `README.md`, and `docs/integrations.md` with one empty section per data source.
