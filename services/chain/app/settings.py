"""Configuration, read from the environment. There are no secrets here."""

import os
from dataclasses import dataclass


def _positive(name: str, default: float) -> float:
    try:
        value = float(os.environ.get(name, ""))
    except ValueError:
        return default
    return value if value > 0 else default


@dataclass(frozen=True)
class Settings:
    # "finney" (mainnet), "test", "local", or a ws:// / wss:// endpoint.
    network: str = "finney"
    # Each chain call, including the first connection, must finish in this time.
    timeout_seconds: float = 20.0
    # How long /subnets and each summary are served from memory.
    cache_ttl_seconds: float = 300.0
    # How long /health reuses the last block number. One block is 12 seconds.
    health_ttl_seconds: float = 12.0
    log_level: str = "INFO"

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            network=os.environ.get("BT_NETWORK", "").strip() or cls.network,
            timeout_seconds=_positive("CHAIN_TIMEOUT_SECONDS", cls.timeout_seconds),
            cache_ttl_seconds=_positive("CACHE_TTL_SECONDS", cls.cache_ttl_seconds),
            log_level=os.environ.get("LOG_LEVEL", "").strip() or cls.log_level,
        )
