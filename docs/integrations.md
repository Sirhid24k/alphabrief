# Integrations

One section per external data source. Each session that wires a source verifies it against live docs or the installed package first, then fills in its section here (CLAUDE.md engineering rule 1). An empty field means "not verified yet", not "none".

The four subnets below count toward the multi-subnet bonus. Taostats, chain reads and GitHub are data sources and do not.

## Subnets

### SN64 Chutes: inference

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Reasoning engine: agent planning, claim extraction, verdicts, summaries, sentiment classification |
| Module | `apps/web/src/lib/subnets/chutes.ts` |
| Env | `CHUTES_API_KEY` |
| Verified on | |
| Endpoint | |
| Models (primary / cheap / fallback) | |
| Limits | |
| Price | |

### SN22 Desearch: web and X search, page extraction

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Targeted evidence retrieval: a team's public claims and the pages that confirm or contradict them |
| Module | `apps/web/src/lib/subnets/desearch.ts` |
| Env | `DESEARCH_API_KEY` |
| Verified on | |
| Endpoint / SDK methods | |
| Limits | |
| Price | |

### SN13 Data Universe (Macrocosmos): social data

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Quantitative social signal: post volume, Reddit coverage and sentiment mix over 7 and 30 days |
| Module | `apps/web/src/lib/subnets/sn13.ts` |
| Env | `MACROCOSMOS_API_KEY` |
| Verified on | |
| Endpoint / SDK methods | |
| Limits | |
| Price | |

### SN75 Hippius: decentralized storage

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Receipts: every report and evidence snapshot stored content-addressed by sha256 |
| Module | `apps/web/src/lib/subnets/hippius.ts` |
| Env | `HIPPIUS_S3_ACCESS_KEY`, `HIPPIUS_S3_SECRET_KEY`, `HIPPIUS_BUCKET`, `HIPPIUS_S3_ENDPOINT` |
| Verified on | |
| Endpoint | |
| Limits | |
| Price | |

## Data sources (not subnet integrations)

### Taostats API

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Subnet metrics: emission share, alpha price, market cap, net flow, validator and miner counts |
| Module | `apps/web/src/lib/data/taostats.ts` (schemas in `taostats-schemas.ts`, mapping in `taostats-mapping.ts`) |
| Env | `TAOSTATS_API_KEY`, optional `TAOSTATS_RATE_LIMIT_PER_MIN` |
| Verified on | 2026-12-10, against `https://api.taostats.io/openapi.json`, the docs at `https://taostats.io/docs` and live responses |
| Endpoint | Base URL `https://api.taostats.io`, every path under `/v1/`. See the table below. |
| Auth | Header `Authorization: <key>`, the key whole with **no** `Bearer` prefix |
| Limits | Free plan: 5 API credits a minute and 10,000 a month (one request is one credit). Over the limit the API answers `429`. No rate-limit headers are sent. Paid plans: 20, 60 and 240 a minute. |
| Price | Free plan, $0. Paid plans are $9, $49 and $199 a month; not needed. |

The previous Taostats API (paths like `/api/dtao/pool/latest/v1`) is retired. Old examples on the web no longer work.

#### Endpoints used

| Endpoint | Used by | What we take |
| --- | --- | --- |
| `GET /v1/subnets/pools` | `listSubnets()` | `symbol`, `price`, `market_cap`, `tao_in_pool`, `timestamp` |
| `GET /v1/subnets/metrics` | `listSubnets()` | `owner`, `registration_timestamp`, `active_validators`, `active_miners`, `emission`, `excess_tao` |
| `GET /v1/subnets/identities` | `listSubnets()` | `subnet_name`, `github_repo`, `subnet_url`, and an X link from `twitter`, `additional`, `subnet_contact` or `description` |
| `GET /v1/subnets/pools/aggregate` | `listSubnets()` | `tao_buy_volume_24_hr`, `tao_sell_volume_24_hr` |
| `GET /v1/subnets/pools/history` | `getSubnetHistory()`, backfill | Daily `price`, `market_cap`, `tao_in_pool`. Takes up to 20 netuids, comma-separated. |
| `GET /v1/subnets/history` | `getSubnetHistory()`, backfill | Daily `emission`, `excess_tao`. One netuid per request. |
| `GET /v1/tokenomics/emission` | `getSubnetHistory()`, backfill | `emission`: TAO the chain emits per block (0.5 TAO since the December 2025 halving) |

Shared behaviour, checked live:

- Collections answer `{ "data": [...], "pagination": {...} }`. `limit` defaults to 50 and stops at 200; `pagination.next_page` is `null` on the last page. With 137 subnets, each "latest" list is one page.
- History takes `frequency=by_day` (one point per 7,200 blocks, about 10:30 UTC), `timestamp_start` in Unix seconds and `order_dir`. Pool history and subnet history return the same block numbers, so the two join on `(netuid, block_number)`.
- Errors answer `{ "status_code": 400, "message": "…" }`.

#### Units

- TAO and alpha amounts are **RAO** integers in a string (1 TAO = 10⁹ RAO). `market_cap` is RAO in a decimal string and can carry a fraction.
- `price` is TAO per alpha in a decimal string.
- The mapping converts with string arithmetic and stores decimal strings in Postgres `numeric`, so no value is rounded. RAO amounts pass 2⁵³.

#### Mapping to our columns

| Column | Source |
| --- | --- |
| `subnets.name` | `identities.subnet_name`. Taostats writes `"Unknown"` for a subnet with no on-chain identity; we store null. |
| `subnets.symbol` | `pools.symbol` |
| `subnets.owner_ss58` | `metrics.owner` (coldkey) |
| `subnets.registered_at` | `metrics.registration_timestamp` |
| `subnets.github_url` | `identities.github_repo`. A bare `owner/repo` gets `https://github.com/` in front. |
| `subnets.website` | `identities.subnet_url`. `https://` is added when the scheme is missing. |
| `subnets.x_handle` | `identities.twitter`, else the handle in an x.com or twitter.com link in `additional`, `subnet_contact` or `description`. Taostats's `twitter` field is always null today; 15 of 137 subnets publish a link elsewhere. |
| `subnets.category` | Not from Taostats (`identities.tags` is always null). Set by a later session; the ingest never overwrites it. |
| `snapshots.taken_at` | `pools.timestamp`, the time Taostats read the pool |
| `snapshots.alpha_price_tao` | `pools.price` |
| `snapshots.market_cap_tao` | `pools.market_cap` ÷ 10⁹ |
| `snapshots.tao_in_pool` | `pools.tao_in_pool` ÷ 10⁹ |
| `snapshots.net_flow_tao_24h` | (`tao_buy_volume_24_hr` − `tao_sell_volume_24_hr`) ÷ 10⁹. Negative means more TAO left the pool than entered. |
| `snapshots.validators` | `metrics.active_validators`: neurons with non-zero dividends |
| `snapshots.miners` | `metrics.active_miners`: neurons with non-zero incentive. This is not the count of registered neurons (`active_keys`, in `raw`). |
| `snapshots.emission_share` | See below |
| `snapshots.raw` | The Taostats rows, unchanged: `{ pool, metrics, aggregate, identity }` for an ingest row, `{ pool, history }` for a backfilled row |

**Emission share.** A subnet's TAO emission in a block is `emission` (TAO injected into its pool) plus `excess_tao` (TAO the chain spends buying its alpha). The share is that sum divided by the TAO emitted to all subnets in the block.

- Daily ingest: the divisor is the sum over all subnets in the same `metrics` response. On 2026-12-10 that sum was 499,999,920 RAO, which is the chain's 0.5 TAO per block less rounding.
- Backfill: the divisor is the chain's per-block emission from `/v1/tokenomics/emission`, read at both ends of the window. If the two differ (a halving fell inside the window) the share is left null. When every subnet is backfilled, the script prints how closely the subnet sum matches the block emission. On the 2026-12-10 run the two matched to six decimal places on all 30 days.

Backfilled rows have no `net_flow_tao_24h`, `validators` or `miners`: Taostats serves no daily history for them.

#### Request budget

| Job | Requests | On the Free plan |
| --- | --- | --- |
| Daily ingest | 4 | A few seconds; about 120 credits a month |
| Backfill, all subnets, 30 days | 166 with 137 subnets (4 + 23 pool batches + 2 + 1 per subnet) | 33.6 minutes, measured on 2026-12-10 |
| Backfill with `--skip-emission` | about 27 | About 5 minutes |

The client caches each URL for 10 minutes, holds requests to the per-minute limit in a sliding window, and retries `408`, `429` and `5xx` with exponential backoff (`Retry-After` wins when present).

#### Deregistered netuids

A netuid can be deregistered and registered again by another team. The ingest detects this by a changed `registered_at` and replaces the `subnets` row whole. Snapshots from the earlier subnet stay under the same netuid, so anything that charts history should filter on `taken_at >= subnets.registered_at`. The backfill already drops history older than the registration. This is common: on 2026-12-10, 16 of 137 netuids had been registered within the previous 30 days.

### Bittensor chain reads (Finney mainnet, read-only)

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Independent on-chain cross-check of Taostats: validator counts, stake concentration |
| Module | `services/chain` (FastAPI), client in `apps/web/src/lib/data/chain.ts` |
| Env | `BT_NETWORK` (service), `CHAIN_SERVICE_URL` (web) |
| Verified on | |
| SDK calls | |
| Limits | |
| Price | Free. No wallet, no extrinsics. |

### GitHub REST

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Builder activity: commits over 30 and 90 days, contributors, last commit date |
| Module | `apps/web/src/lib/data/github.ts` |
| Env | `GITHUB_TOKEN` (optional) |
| Verified on | |
| Endpoint | |
| Limits | |
| Price | |

## Infrastructure (not data sources)

### Supabase Postgres

| Field | Value |
| --- | --- |
| Role in AlphaBrief | The store every feature reads from: subnets, snapshots, and later reports, evidence, receipts, watchlists and usage events |
| Module | `apps/web/src/lib/supabase/admin.ts` (service role, server only), `apps/web/src/lib/data/store.ts` |
| Env | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Verified on | 2026-12-10 |
| Keys | The project uses the new key format: publishable `sb_publishable_…` for the browser, secret `sb_secret_…` for the server. `@supabase/supabase-js` 2.120 accepts both in place of the old anon and service-role JWTs. |
| Schema | `supabase/migrations/0001_init.sql`. Row level security is on for every table. Public read on `subnets`, `snapshots` and public `reports`; `usage_events` is reachable only through the views `usage_daily` and `usage_by_subnet`. |
| Applying a migration | The API keys cannot run DDL. Paste the file into the dashboard's SQL Editor, or run `npx supabase db push` after `npx supabase link`. Every statement in `0001_init.sql` can run twice. |
| Tested by | `apps/web/test/migration.test.ts` applies the real file to an in-memory Postgres (PGlite) and checks each access rule |

### Vercel Cron

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Runs the daily ingest |
| Config | `apps/web/vercel.json`: `/api/cron/ingest` at `15 0 * * *` (UTC) |
| Verified on | 2026-12-10, against `https://vercel.com/docs/cron-jobs` |
| How it calls | HTTP **GET** to the production deployment, with `Authorization: Bearer $CRON_SECRET` when the project has that variable. The route accepts GET and POST. |
| Limits | Hobby plan: each job at most once a day, fired at any minute within the scheduled hour. A deployment keeps the `CRON_SECRET` it was built with, so changing the secret needs a redeploy. |
