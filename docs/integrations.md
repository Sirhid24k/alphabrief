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
| Module | `apps/web/src/lib/data/taostats.ts` |
| Env | `TAOSTATS_API_KEY` |
| Verified on | |
| Endpoint | |
| Limits | |
| Price | |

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
