# AlphaBrief

Due diligence for Bittensor subnets, with receipts: paste a subnet and get a cited brief that checks the team's claims against evidence.

> **Work in progress.** Built for the 2026 Bittensor Global Hackathon (track: Build with Bittensor Subnets). The full README, with setup instructions and architecture, lands with the first deployable version. Not financial advice.

## Built on four Bittensor subnets

| Subnet | Netuid | Job in AlphaBrief |
| --- | --- | --- |
| Chutes | 64 | Reasoning engine |
| Desearch | 22 | Evidence retrieval |
| Data Universe | 13 | Social signal |
| Hippius | 75 | Receipts storage |

Taostats and read-only Finney chain reads are data sources, not subnet integrations.

## Repository

| Path | What it holds |
| --- | --- |
| `apps/web` | Next.js app |
| `services/chain` | FastAPI service for read-only Bittensor chain reads |
| `supabase` | Database config and migrations |
| `scripts` | Command-line jobs: ingest, backfill |
| `docs` | Changelog and integration notes |

## Development

```bash
pnpm install
pnpm dev          # web app on http://localhost:3000
pnpm lint && pnpm typecheck && pnpm test
```

Subnet data (needs `apps/web/.env.local`, copied from `apps/web/.env.example`, and `supabase/migrations/0001_init.sql` applied to the Supabase project):

```bash
pnpm ingest --dry-run   # read Taostats and map it; writes nothing
pnpm ingest             # upsert every subnet and write one snapshot each
pnpm backfill           # 30 days of daily history per subnet
```

```bash
cd services/chain
python -m venv .venv && . .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload                  # GET /health
ruff check . && pytest
```

See [DISCLOSURE.md](DISCLOSURE.md) and [docs/CHANGELOG.md](docs/CHANGELOG.md). MIT licensed.
