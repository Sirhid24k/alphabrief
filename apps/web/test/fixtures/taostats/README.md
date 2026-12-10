# Taostats fixtures

Real responses from the Taostats API v1, recorded on 2026-12-10 between 00:17 and 00:22 UTC. Tests read these files, so CI never calls Taostats.

| File | Request |
| --- | --- |
| `pools.json` | `GET /v1/subnets/pools?limit=200` |
| `metrics.json` | `GET /v1/subnets/metrics?limit=200` |
| `identities.json` | `GET /v1/subnets/identities?limit=200` |
| `pools-aggregate.json` | `GET /v1/subnets/pools/aggregate?limit=200&order_by=netuid&order_dir=asc` |
| `pools-history.json` | `GET /v1/subnets/pools/history?netuid=64,13&frequency=by_day&timestamp_start=…&order_dir=asc` (4 days) |
| `subnets-history.json` | `GET /v1/subnets/history?netuid=64&frequency=by_day&timestamp_start=…&order_dir=asc` (4 days) |
| `tokenomics-emission.json` | `GET /v1/tokenomics/emission?limit=3` |

The first four hold all 137 subnets live at that time (netuid 0 to 136).

Two edits were made to the recordings, and nothing else:

- `pools-aggregate.json`: `seven_day_prices` is cut to its first 2 points per subnet (it has about 45), to keep the file small.
- `identities.json`: the 87 email addresses in `subnet_contact` are replaced with `contact@example.com`. They are public on chain, but a test fixture has no use for them.

The files are written one row per line so a diff stays readable.
