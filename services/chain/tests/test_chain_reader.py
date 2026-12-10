"""The SDK adapter, driven by a stand-in for `bittensor.Client`.

The stand-in has the same attribute names as the SDK objects the adapter
reads. `test_sdk_contract.py` checks those names against the real package.
"""

import asyncio
from types import SimpleNamespace
from typing import Any

import pytest

from app.chain import BittensorReader, ChainUnavailable, network_label


def balance(rao: int) -> SimpleNamespace:
    return SimpleNamespace(rao=rao)


def sdk_neuron(uid: int, **fields: Any) -> SimpleNamespace:
    defaults = {
        "uid": uid,
        "hotkey": f"hot{uid}",
        "coldkey": f"cold{uid}",
        "validator_permit": False,
        "incentive": 0.0,
        "dividends": 0.0,
        "alpha_stake": balance(0),
        "tao_stake": balance(0),
        "total_stake": balance(0),
    }
    return SimpleNamespace(**{**defaults, **fields})


class FakeSubnets:
    def __init__(self) -> None:
        self.metagraph_kwargs: list[dict[str, Any]] = []

    async def all(self) -> list[SimpleNamespace]:
        # Deliberately out of order: the adapter sorts by netuid.
        return [
            SimpleNamespace(netuid=64, tempo=360, neuron_count=256),
            SimpleNamespace(netuid=0, tempo=100, neuron_count=64),
            SimpleNamespace(netuid=16, tempo=360, neuron_count=12),
        ]

    async def subnet_names(self) -> dict[int, str]:
        return {64: "Chutes", 16: "   "}

    async def metagraph(self, netuid: int, **kwargs: Any) -> SimpleNamespace | None:
        self.metagraph_kwargs.append(kwargs)
        if netuid != 64:
            return None
        return SimpleNamespace(
            netuid=64,
            name="Chutes",
            block=9_688_648,
            tempo=360,
            owner_coldkey="5Owner",
            owner_hotkey="5OwnerHot",
            price=0.0573,
            neurons=[
                sdk_neuron(
                    0,
                    validator_permit=True,
                    dividends=1.0,
                    alpha_stake=balance(2_000_000_000),
                    tao_stake=balance(500_000_000),
                    total_stake=balance(2_090_000_000),
                ),
                sdk_neuron(1, incentive=1.0),
            ],
        )


class FakeClient:
    def __init__(self) -> None:
        self.subnets = FakeSubnets()
        self.closed = False
        self.block_delay = 0.0
        self.block_error: Exception | None = None
        self.storage_reads: list[tuple[str, str]] = []

    async def block(self) -> int:
        if self.block_delay:
            await asyncio.sleep(self.block_delay)
        if self.block_error:
            raise self.block_error
        return 9_688_647

    async def query_map(self, item: tuple[str, str]) -> list[tuple[int, str]]:
        self.storage_reads.append(item)
        return [(64, "5Owner"), (16, "5Other")]

    async def close(self) -> None:
        self.closed = True


class Connector:
    """Hands out a new FakeClient per connection and remembers them all."""

    def __init__(self) -> None:
        self.clients: list[FakeClient] = []
        self.networks: list[str] = []
        self.error: Exception | None = None

    async def __call__(self, network: str) -> FakeClient:
        self.networks.append(network)
        if self.error:
            raise self.error
        client = FakeClient()
        self.clients.append(client)
        return client


def make(timeout: float = 5.0, network: str = "finney") -> tuple[BittensorReader, Connector]:
    connector = Connector()
    return BittensorReader(network, timeout_seconds=timeout, connect=connector), connector


def test_reads_the_head_block() -> None:
    async def scenario() -> None:
        reader, connector = make()
        assert await reader.head_block() == 9_688_647
        assert connector.networks == ["finney"]

    asyncio.run(scenario())


def test_connects_once_and_reuses_the_client() -> None:
    async def scenario() -> None:
        reader, connector = make()
        await asyncio.gather(reader.head_block(), reader.head_block(), reader.list_subnets())
        await reader.head_block()
        assert len(connector.clients) == 1

    asyncio.run(scenario())


def test_lists_subnets_with_names_and_owners_in_netuid_order() -> None:
    async def scenario() -> None:
        reader, connector = make()
        rows = await reader.list_subnets()

        assert [(r.netuid, r.name, r.owner, r.tempo, r.neurons) for r in rows] == [
            (0, None, None, 100, 64),
            (16, None, "5Other", 360, 12),
            (64, "Chutes", "5Owner", 360, 256),
        ]
        assert connector.clients[0].storage_reads == [("SubtensorModule", "SubnetOwner")]

    asyncio.run(scenario())


def test_maps_a_metagraph_to_the_service_snapshot() -> None:
    async def scenario() -> None:
        reader, connector = make()
        snapshot = await reader.metagraph(64)

        assert snapshot is not None
        assert (snapshot.netuid, snapshot.name, snapshot.block, snapshot.tempo) == (
            64,
            "Chutes",
            9_688_648,
            360,
        )
        assert (snapshot.owner_coldkey, snapshot.owner_hotkey, snapshot.price) == (
            "5Owner",
            "5OwnerHot",
            0.0573,
        )
        first = snapshot.neurons[0]
        assert (first.alpha_stake_rao, first.tao_stake_rao, first.total_stake_rao) == (
            2_000_000_000,
            500_000_000,
            2_090_000_000,
        )
        assert first.validator_permit is True
        assert snapshot.neurons[1].incentive == 1.0
        # Commitments are two extra storage maps the summary never uses.
        assert connector.clients[0].subnets.metagraph_kwargs == [{"commitments": False}]

    asyncio.run(scenario())


def test_a_subnet_that_does_not_exist_is_none_not_an_error() -> None:
    async def scenario() -> None:
        reader, _ = make()
        assert await reader.metagraph(9999) is None

    asyncio.run(scenario())


def test_a_slow_call_times_out_and_the_next_call_reconnects() -> None:
    async def scenario() -> None:
        reader, connector = make(timeout=0.05)
        await reader.head_block()
        connector.clients[0].block_delay = 1.0

        with pytest.raises(ChainUnavailable) as failure:
            await reader.head_block()
        assert failure.value.reason == "head_block timed out after 0.05 s on finney"
        assert connector.clients[0].closed is True

        assert await reader.head_block() == 9_688_647
        assert len(connector.clients) == 2

    asyncio.run(scenario())


def test_an_sdk_error_becomes_unavailable_with_a_one_line_reason() -> None:
    async def scenario() -> None:
        reader, connector = make()
        await reader.head_block()
        connector.clients[0].block_error = RuntimeError("socket closed\n  while   reading")

        with pytest.raises(ChainUnavailable) as failure:
            await reader.head_block()
        assert (
            failure.value.reason
            == "head_block failed on finney: RuntimeError: socket closed while reading"
        )
        assert connector.clients[0].closed is True

    asyncio.run(scenario())


def test_a_failed_connection_is_retried_on_the_next_call() -> None:
    async def scenario() -> None:
        reader, connector = make()
        connector.error = ConnectionError("could not connect to any endpoint")

        with pytest.raises(ChainUnavailable, match="ConnectionError: could not connect"):
            await reader.list_subnets()

        connector.error = None
        assert len(await reader.list_subnets()) == 3
        assert connector.networks == ["finney", "finney"]

    asyncio.run(scenario())


def test_a_missing_sdk_is_reported_plainly() -> None:
    async def scenario() -> None:
        reader, connector = make()
        connector.error = ModuleNotFoundError("No module named 'bittensor'")

        with pytest.raises(ChainUnavailable) as failure:
            await reader.head_block()
        assert "bittensor SDK is not installed" in failure.value.reason

    asyncio.run(scenario())


def test_close_closes_the_client_and_is_safe_to_repeat() -> None:
    async def scenario() -> None:
        reader, connector = make()
        await reader.close()
        await reader.head_block()
        await reader.close()
        await reader.close()
        assert connector.clients[0].closed is True

    asyncio.run(scenario())


class TestNetworkLabel:
    def test_a_network_name_is_shown_as_is(self) -> None:
        assert network_label("finney") == "finney"
        assert network_label("test") == "test"

    def test_a_custom_endpoint_is_cut_down_to_scheme_and_host(self) -> None:
        assert (
            network_label("wss://rpc.example.com/v1/SECRETKEY?token=abc") == "wss://rpc.example.com"
        )
        assert network_label("ws://user:pass@127.0.0.1:9944/path") == "ws://127.0.0.1:9944"

    def test_a_key_in_the_endpoint_never_reaches_a_response(self) -> None:
        async def scenario() -> None:
            endpoint = "wss://rpc.example.com/v1/SECRETKEY"
            reader, connector = make(network=endpoint)
            connector.error = ConnectionError(f"cannot reach {endpoint}")

            assert reader.network == "wss://rpc.example.com"
            with pytest.raises(ChainUnavailable) as failure:
                await reader.head_block()
            assert "SECRETKEY" not in failure.value.reason
            # The SDK still gets the full endpoint.
            assert connector.networks == [endpoint]

        asyncio.run(scenario())
