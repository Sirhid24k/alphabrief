# Changelog

Dated record of work on AlphaBrief during the 2026 Bittensor Global Hackathon (Nov 27, 2026 to Jan 12, 2027). Newest first.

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
