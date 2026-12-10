"""The only module that touches the bittensor SDK.

Read-only by construction: it calls four reads and nothing else. It never
imports or loads a wallet and never plans, signs or submits an extrinsic.
`tests/test_read_only.py` checks that against this file's syntax tree.

SDK calls used (bittensor 11.3, verified against the installed package and
live Finney on 2026-12-10; see docs/integrations.md):

    client = bittensor.Client(network)          # async client, no wallet
    await client.connect()
    await client.block()                        # head block number
    await client.subnets.all()                  # SubnetInfo: netuid, tempo, neuron_count
    await client.subnets.subnet_names()         # {netuid: name}
    await client.query_map(("SubtensorModule", "SubnetOwner"))   # [(netuid, coldkey)]
    await client.subnets.metagraph(netuid, commitments=False)    # Metagraph or None
"""

import asyncio
import contextlib
import logging
import time
from collections.abc import Awaitable, Callable
from typing import Any, Protocol, TypeVar
from urllib.parse import urlsplit

from .summary import MetagraphSnapshot, NeuronRow, SubnetRow

log = logging.getLogger("chain")

T = TypeVar("T")

SUBNET_OWNER_STORAGE = ("SubtensorModule", "SubnetOwner")


class ChainUnavailable(Exception):
    """The chain could not be read. `reason` is safe to show to a caller."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


class ChainReader(Protocol):
    network: str

    async def head_block(self) -> int: ...

    async def list_subnets(self) -> list[SubnetRow]: ...

    async def metagraph(self, netuid: int) -> MetagraphSnapshot | None: ...

    async def close(self) -> None: ...


async def _connect(network: str) -> Any:
    # Imported here, not at module level: the SDK has no Windows build, and the
    # rest of the service (and its tests) must import without it.
    import bittensor

    client = bittensor.Client(network)
    await client.connect()
    return client


def _text(value: Any) -> str | None:
    text = str(value).strip() if value is not None else ""
    return text or None


def network_label(network: str) -> str:
    """The name shown in responses and logs.

    A network name ("finney") is shown as is. A custom endpoint is cut down to
    scheme and host, because a private RPC URL can carry a key in its path or
    query and this service's answers are public.
    """
    parts = urlsplit(network)
    if parts.scheme in ("ws", "wss") and parts.hostname:
        port = f":{parts.port}" if parts.port else ""
        return f"{parts.scheme}://{parts.hostname}{port}"
    return network


class BittensorReader:
    """Reads Finney through one shared SDK client, with a timeout per call.

    The client connects on first use. After any failure it is dropped, so the
    next call starts from a fresh connection instead of a broken one.
    """

    def __init__(
        self,
        network: str = "finney",
        timeout_seconds: float = 20.0,
        connect: Callable[[str], Awaitable[Any]] = _connect,
    ) -> None:
        self.network = network_label(network)
        self._endpoint = network
        self._timeout = timeout_seconds
        self._connect = connect
        self._client: Any | None = None
        self._lock = asyncio.Lock()

    async def head_block(self) -> int:
        return int(await self._call("head_block", lambda client: client.block()))

    async def list_subnets(self) -> list[SubnetRow]:
        async def read(client: Any) -> list[SubnetRow]:
            infos, names, owners = await asyncio.gather(
                client.subnets.all(),
                client.subnets.subnet_names(),
                client.query_map(SUBNET_OWNER_STORAGE),
            )
            owner_of = {int(netuid): _text(owner) for netuid, owner in owners}
            return [
                SubnetRow(
                    netuid=int(info.netuid),
                    name=_text(names.get(int(info.netuid))),
                    owner=owner_of.get(int(info.netuid)),
                    tempo=int(info.tempo),
                    neurons=int(info.neuron_count),
                )
                for info in sorted(infos, key=lambda info: int(info.netuid))
            ]

        return await self._call("list_subnets", read)

    async def metagraph(self, netuid: int) -> MetagraphSnapshot | None:
        async def read(client: Any) -> MetagraphSnapshot | None:
            # Commitments are two extra storage maps this service has no use for.
            graph = await client.subnets.metagraph(netuid, commitments=False)
            if graph is None:
                return None
            return MetagraphSnapshot(
                netuid=int(graph.netuid),
                name=_text(graph.name),
                block=int(graph.block),
                tempo=int(graph.tempo),
                owner_coldkey=_text(graph.owner_coldkey),
                owner_hotkey=_text(graph.owner_hotkey),
                price=None if graph.price is None else float(graph.price),
                neurons=tuple(
                    NeuronRow(
                        uid=int(neuron.uid),
                        hotkey=str(neuron.hotkey),
                        coldkey=str(neuron.coldkey),
                        validator_permit=bool(neuron.validator_permit),
                        incentive=float(neuron.incentive),
                        dividends=float(neuron.dividends),
                        alpha_stake_rao=int(neuron.alpha_stake.rao),
                        tao_stake_rao=int(neuron.tao_stake.rao),
                        total_stake_rao=int(neuron.total_stake.rao),
                    )
                    for neuron in graph.neurons
                ),
            )

        return await self._call(f"metagraph({netuid})", read)

    async def close(self) -> None:
        async with self._lock:
            await self._drop()

    async def _client_or_connect(self) -> Any:
        async with self._lock:
            if self._client is None:
                self._client = await self._connect(self._endpoint)
            return self._client

    async def _drop(self) -> None:
        client, self._client = self._client, None
        if client is not None:
            with contextlib.suppress(Exception):
                await asyncio.wait_for(client.close(), timeout=5)

    async def _call(self, name: str, read: Callable[[Any], Awaitable[T]]) -> T:
        started = time.perf_counter()

        async def run() -> T:
            return await read(await self._client_or_connect())

        try:
            result = await asyncio.wait_for(run(), timeout=self._timeout)
        except ImportError as error:
            reason = (
                "the bittensor SDK is not installed here (it has no Windows build; "
                "run the service on Linux, macOS, WSL or Docker)"
            )
            self._log(name, started, ok=False, reason=reason)
            raise ChainUnavailable(reason) from error
        except TimeoutError as error:
            reason = f"{name} timed out after {self._timeout:g} s on {self.network}"
            await self._fail(name, started, reason)
            raise ChainUnavailable(reason) from error
        except Exception as error:
            detail = " ".join(str(error).replace(self._endpoint, self.network).split())[:200]
            reason = f"{name} failed on {self.network}: {type(error).__name__}"
            if detail:
                reason = f"{reason}: {detail}"
            await self._fail(name, started, reason)
            raise ChainUnavailable(reason) from error

        self._log(name, started, ok=True)
        return result

    async def _fail(self, name: str, started: float, reason: str) -> None:
        self._log(name, started, ok=False, reason=reason)
        async with self._lock:
            await self._drop()

    def _log(self, name: str, started: float, *, ok: bool, reason: str | None = None) -> None:
        fields: dict[str, Any] = {
            "event": "chain_call",
            "call": name,
            "network": self.network,
            "ok": ok,
            "duration_ms": round((time.perf_counter() - started) * 1000),
        }
        if reason:
            fields["reason"] = reason
        log.log(logging.INFO if ok else logging.WARNING, name, extra={"fields": fields})
