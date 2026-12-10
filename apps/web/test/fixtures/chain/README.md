# Chain service fixtures

Real responses from the chain service (`services/chain`) running against Finney mainnet, recorded on 2026-12-10 at block 9,688,668. Tests read these files, so CI never calls the service or the chain.

| File | Request |
| --- | --- |
| `health.json` | `GET /health` |
| `subnets.json` | `GET /subnets` (all 137 subnets) |
| `summary-sn64.json` | `GET /subnets/64/summary` |
| `summary-not-found.json` | `GET /subnets/9999/summary` (HTTP 404) |

Nothing was edited. Everything in them is public chain state.
