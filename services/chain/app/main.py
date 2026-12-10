"""AlphaBrief chain service.

Read-only Bittensor reads that cross-check Taostats. This service never loads
a wallet and never submits an extrinsic: it reads public chain state and
serves a few numbers about it.

    GET /health                      is the chain reachable, and at which block
    GET /subnets                     every subnet: netuid, name, owner, tempo
    GET /subnets/{netuid}/summary    validators, miners, stake and concentration

Answers are cached in memory for five minutes. When the chain cannot be read,
the data endpoints answer 503 with the reason.
"""

import logging
import time
from collections.abc import AsyncIterator, Awaitable, Callable, MutableMapping
from contextlib import asynccontextmanager
from typing import Annotated, Any

from fastapi import FastAPI, Path, Request, Response
from fastapi.responses import JSONResponse

from .cache import TTLCache
from .chain import BittensorReader, ChainReader, ChainUnavailable
from .logging_config import configure_logging
from .models import ErrorBody, Health, SubnetListing, SubnetSummary
from .settings import Settings
from .summary import SubnetRow, summarize

log = logging.getLogger("http")

Scope = MutableMapping[str, Any]
Message = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]

# A netuid is a u16 on chain.
MAX_NETUID = 65_535


class RequestLogMiddleware:
    """Logs one JSON line per request: method, path, status, duration, cache."""

    def __init__(self, app: Callable[[Scope, Receive, Send], Awaitable[None]]) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = time.perf_counter()
        fields: dict[str, Any] = {
            "event": "request",
            "method": scope["method"],
            "path": scope["path"],
            "status": 500,
        }

        async def send_and_record(message: Message) -> None:
            if message["type"] == "http.response.start":
                fields["status"] = message["status"]
                for name, value in message.get("headers", []):
                    if name == b"x-cache":
                        fields["cache"] = value.decode()
            await send(message)

        try:
            await self.app(scope, receive, send_and_record)
        finally:
            fields["duration_ms"] = round((time.perf_counter() - started) * 1000)
            log.info("request", extra={"fields": fields})


def create_app(reader: ChainReader | None = None, settings: Settings | None = None) -> FastAPI:
    """Builds the app. Tests pass a fake `reader`; production reads Finney."""
    config = settings or Settings.from_env()
    configure_logging(config.log_level)
    chain: ChainReader = reader or BittensorReader(config.network, config.timeout_seconds)
    network = chain.network

    data_cache: TTLCache[Any] = TTLCache(config.cache_ttl_seconds)
    health_cache: TTLCache[int] = TTLCache(config.health_ttl_seconds, max_entries=1)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        await chain.close()

    app = FastAPI(
        title="AlphaBrief chain service",
        version="0.2.0",
        description=(
            "Read-only Bittensor chain reads that cross-check Taostats. No wallet, no extrinsics."
        ),
        lifespan=lifespan,
    )
    app.add_middleware(RequestLogMiddleware)

    @app.exception_handler(ChainUnavailable)
    async def chain_unavailable(_: Request, error: ChainUnavailable) -> JSONResponse:
        body = ErrorBody(error="chain_unavailable", reason=error.reason, network=network)
        return JSONResponse(body.model_dump(), status_code=503, headers={"Retry-After": "30"})

    @app.get("/")
    async def index() -> dict[str, Any]:
        return {
            "service": "AlphaBrief chain service",
            "network": network,
            "read_only": True,
            "endpoints": ["/health", "/subnets", "/subnets/{netuid}/summary", "/docs"],
        }

    @app.get("/health")
    async def health() -> Health:
        try:
            block, _ = await health_cache.get_or_load("block", chain.head_block)
        except ChainUnavailable as error:
            return Health(ok=False, network=network, block=None, reason=error.reason)
        return Health(ok=True, network=network, block=block)

    @app.get("/subnets", responses={503: {"model": ErrorBody}})
    async def subnets(response: Response) -> list[SubnetListing]:
        rows: list[SubnetRow]
        rows, hit = await data_cache.get_or_load("subnets", chain.list_subnets)
        response.headers["X-Cache"] = "hit" if hit else "miss"
        return [
            SubnetListing(
                netuid=row.netuid,
                name=row.name,
                owner=row.owner,
                tempo=row.tempo,
                neurons=row.neurons,
            )
            for row in rows
        ]

    @app.get(
        "/subnets/{netuid}/summary",
        response_model=SubnetSummary,
        responses={404: {"model": ErrorBody}, 503: {"model": ErrorBody}},
    )
    async def subnet_summary(
        netuid: Annotated[int, Path(ge=0, le=MAX_NETUID)], response: Response
    ) -> SubnetSummary | JSONResponse:
        async def load() -> SubnetSummary | None:
            snapshot = await chain.metagraph(netuid)
            return None if snapshot is None else summarize(snapshot, network)

        summary: SubnetSummary | None
        summary, hit = await data_cache.get_or_load(f"summary:{netuid}", load)
        cache_header = {"X-Cache": "hit" if hit else "miss"}

        if summary is None:
            body = ErrorBody(
                error="subnet_not_found",
                reason=f"There is no subnet with netuid {netuid} on {network}.",
                network=network,
            )
            return JSONResponse(body.model_dump(), status_code=404, headers=cache_header)

        response.headers.update(cache_header)
        return summary

    return app


app = create_app()
