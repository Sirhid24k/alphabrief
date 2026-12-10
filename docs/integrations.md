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
| Role in AlphaBrief | Independent on-chain cross-check of Taostats (validator and miner counts, owner), plus stake and incentive concentration that Taostats does not serve |
| Module | `services/chain` (FastAPI). Web client `apps/web/src/lib/data/chain.ts`, comparison in `apps/web/src/lib/data/cross-check.ts` |
| Env | Service: `BT_NETWORK` (default `finney`), optional `CHAIN_TIMEOUT_SECONDS` (20), `CACHE_TTL_SECONDS` (300), `LOG_LEVEL`. Web: `CHAIN_SERVICE_URL` |
| Verified on | 2026-12-10, against the installed package `bittensor` 11.3.8 and live Finney (block 9,688,6xx) |
| SDK | `bittensor>=11.3.8,<12`. Version 11 is a rewrite: one lean package (SDK and `btcli`), an async `bittensor.Client` with read namespaces, repository `RaoFoundation/subtensor`. Old snippets (`bt.subtensor()`, `bt.metagraph()`, `MockSubtensor`) do not apply. |
| Endpoint | The SDK's default for `finney`: `wss://entrypoint-finney.opentensor.ai:443`, with the SDK's built-in fallback endpoints |
| Limits | Public RPC, no key and no published quota. First connection about 9 s; then head block 0.2 s, subnet list 2 s, one metagraph 0.7 s. The service caches answers for 5 minutes and times out each call at 20 s. |
| Price | Free. No wallet, no extrinsics. |

#### SDK calls used

All in `services/chain/app/chain.py`, the only file that imports the SDK:

| Call | Returns | Used for |
| --- | --- | --- |
| `client = bittensor.Client(network)`, `await client.connect()` | Async client. No wallet is involved. | Connection |
| `await client.block()` | Head block number | `/health` |
| `await client.subnets.all()` | `SubnetInfo` per subnet: `netuid`, `tempo`, `neuron_count` (four batched storage-map reads) | `/subnets` |
| `await client.subnets.subnet_names()` | `{netuid: name}` from `SubnetIdentitiesV3` | `/subnets` |
| `await client.query_map(("SubtensorModule", "SubnetOwner"))` | `[(netuid, owner coldkey)]` | `/subnets` |
| `await client.subnets.metagraph(netuid, commitments=False)` | `Metagraph` (one runtime-API call, `SubnetInfoRuntimeApi.get_metagraph`), or `None` if the subnet does not exist | `/subnets/{netuid}/summary` |

From the `Metagraph` we read `name`, `block`, `tempo`, `owner_coldkey`, `owner_hotkey`, `price` and, per neuron, `validator_permit`, `incentive`, `dividends` (both 0 to 1), `alpha_stake`, `tao_stake`, `total_stake` (`Balance`, read through `.rao`).

Read-only is enforced, not only intended: `tests/test_read_only.py` parses the service's source and fails if the client is used for anything but the calls above, if any method that plans, signs or submits is referenced, or if any identifier mentions a wallet or key. `tests/test_sdk_contract.py` checks that the installed SDK still has these calls and fields; it runs in CI on every push.

#### Endpoints of the service

| Endpoint | Answer |
| --- | --- |
| `GET /health` | `{ok, network, block, reason}`. Always HTTP 200 while the process is up; `ok` is false with a `reason` when the chain cannot be read, so a host does not restart a healthy process over an RPC hiccup. |
| `GET /subnets` | `[{netuid, name, owner, tempo, neurons}]` |
| `GET /subnets/{netuid}/summary` | See below. 404 `subnet_not_found` if the chain has no such subnet. |
| any data endpoint, chain unreachable | HTTP 503 `{error: "chain_unavailable", reason, network}` with `Retry-After: 30` |

Summary fields and their exact meaning:

| Field | Meaning |
| --- | --- |
| `validators` | Neurons with `dividends > 0`. Same rule as Taostats `active_validators`. |
| `miners` | Neurons with `incentive > 0`. Same rule as Taostats `active_miners`. |
| `validator_permits`, `neurons` | Permit holders; registered neurons |
| `miner_coldkeys` | Distinct coldkeys behind the miners. Fewer coldkeys than miners means one operator runs several. |
| `alpha_stake`, `root_tao_stake` | Alpha staked to the registered hotkeys; root TAO backing them (the same root TAO backs a validator on every subnet) |
| `total_stake_tao` | `alpha_stake` × spot price. Root TAO is not added. On Root the price is 1. |
| `top10_validator_stake_share` | Share of stake weight (`total_stake`) held by the 10 largest permit holders |
| `hhi_stake` | Herfindahl index, 0 to 1, of stake weight across permit holders |
| `hhi_incentive`, `hhi_incentive_by_coldkey` | Herfindahl index of incentive across hotkeys, and after grouping hotkeys by coldkey |

Concentration figures are null, not 0, when there is nothing to measure.

#### Cross-check against Taostats

`crossCheck(taostats, chain)` compares validators, miners and the owner address and returns `match`, `mismatch` or `unavailable` for each, with one plain sentence per check. Counts may differ by 1 and still match, because the two sources read different blocks. Checked live on 2026-12-10 with `pnpm crosscheck`: SN64 (14 validators, 15 miners) and SN13 (8 validators, 242 miners) matched exactly, owner included.

#### Cross-check on the subnet page

`GET /api/subnets/{netuid}/chain` (`apps/web/src/app/api/subnets/[netuid]/chain/route.ts`) feeds the Chain cross-check card. It compares the newest **stored** Taostats snapshot that has neuron counts with a chain read made at request time, so it costs no Taostats request. Added 2026-12-10.

| Field | Value |
| --- | --- |
| Answer | `{ netuid, taostats, chain, check, flags, taostatsAgeHours, caveat, checkedAt }`, built by `buildChainCheck()` in `lib/data/chain-check.ts` |
| Status codes | 200 whenever it can say something, also when the chain service is down (`chain.status` is then `unavailable` with the reason). 400 only for a netuid that is not a whole number from 0 to 65535. |
| Timeout | The chain read is cut off at 8 s; the route sets `maxDuration = 15` |
| Caching | `public, s-maxage=300, stale-while-revalidate=600` for a good chain read; `no-store` for anything else, so a sleeping service is asked again |
| Staleness | The stored snapshot can be a day old. When a count differs and the snapshot is more than 2 hours old (an epoch is about 72 minutes), the answer carries a caveat that time may explain part of the difference. |
| In the page | The card asks after the page is on screen, shows a skeleton, and asks again up to 3 times, 20 s apart, while the service wakes |

#### Running it

The SDK's native core, `bittensor-core`, ships wheels for Linux and macOS only. On Windows the service runs in Docker or WSL (`services/chain/dev-wsl.sh` explains the WSL setup); the unit tests run anywhere because they use recorded chain data.

#### Hosting (Render)

Live at `https://alphabrief-chain.onrender.com` since 2026-12-10. `render.yaml` at the repo root describes the service: Docker runtime, free plan, Frankfurt, `rootDir: services/chain`, health check `/health`, deploy after CI passes. Render was given the repo by its public URL, without a GitHub connection, so the deploy-after-CI trigger is inactive and a change needs a Manual Deploy in the Render dashboard until the GitHub account is connected. Verified against `https://render.com/docs/blueprint-spec` on 2026-12-10. On the free plan the service sleeps after 15 idle minutes and takes about a minute to wake, and a workspace gets 750 instance hours a month. The web client treats a sleeping service as "unavailable" and the brief says the cross-check is missing.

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
| Reading for pages | `apps/web/src/lib/supabase/public.ts` (publishable key, so only what row level security makes public) and `apps/web/src/lib/data/queries.ts`. Added 2026-12-10. Next.js may reuse an answer for 600 s. |
| Row limit | The API returns at most 1,000 rows per request (checked 2026-12-10: `Content-Range: 0-999/1480`). `snapshotsSince()` pages with `.range()` in a total order (`taken_at desc, netuid`). |
| Explorer query | No "latest per subnet" view: PostgREST has no `distinct on`, and the table needs the value 7 days back and the days between anyway. One window of 9 days ending on the newest snapshot (about 1,350 rows, 2 pages) gives the latest figures, the 7-day change and the sparkline. |
| JSON columns | A field inside `raw` is selected with `description:raw->identity->>description` and filtered with `.not("raw->identity", "is", null)`. Only ingest rows carry `raw.identity`; backfilled rows do not. |

### Recharts (charts)

| Field | Value |
| --- | --- |
| Role in AlphaBrief | The line and bar charts on the subnet page |
| Module | `apps/web/src/components/subnet/chart-canvas.tsx`, the only file that imports it; loaded on demand by `history-charts.tsx` with `next/dynamic` and `ssr: false` |
| Version | `recharts` 3.11.3 with peer `react-is`, checked against the installed types on 2026-12-10 |
| API used | `ResponsiveContainer`, `LineChart`, `BarChart`, `Line`, `Bar`, `XAxis`, `YAxis`, `CartesianGrid`, `ReferenceLine`, `Tooltip` with a `content` function (`TooltipContentProps`), `accessibilityLayer` |
| Notes | Colours are passed as CSS variables (`stroke="var(--text)"`), so charts follow the theme with no script. The y-axis range and ticks come from `lib/chart-scale.ts`, not from Recharts' defaults. |

### Vercel Cron

| Field | Value |
| --- | --- |
| Role in AlphaBrief | Runs the daily ingest |
| Config | `apps/web/vercel.json`: `/api/cron/ingest` at `15 0 * * *` (UTC) |
| Verified on | 2026-12-10, against `https://vercel.com/docs/cron-jobs` |
| How it calls | HTTP **GET** to the production deployment, with `Authorization: Bearer $CRON_SECRET` when the project has that variable. The route accepts GET and POST. |
| Limits | Hobby plan: each job at most once a day, fired at any minute within the scheduled hour. A deployment keeps the `CRON_SECRET` it was built with, so changing the secret needs a redeploy. |
