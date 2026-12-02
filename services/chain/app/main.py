"""AlphaBrief chain service.

Read-only Bittensor reads that cross-check Taostats. This service never loads a
wallet and never submits extrinsics. Session 03 adds the bittensor SDK reads;
for now it only answers the health check.
"""

from fastapi import FastAPI

app = FastAPI(
    title="AlphaBrief chain service",
    version="0.1.0",
    description="Read-only Bittensor chain reads (Finney mainnet). No wallet, no extrinsics.",
)


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}
