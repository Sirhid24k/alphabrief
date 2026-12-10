"""Test helpers: recorded chain data and a chain reader that needs no network."""

import json
from pathlib import Path

from app.chain import ChainUnavailable
from app.summary import MetagraphSnapshot, NeuronRow, SubnetRow

FIXTURES = Path(__file__).parent / "fixtures"


def load_json(name: str) -> dict:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def load_snapshot(name: str) -> MetagraphSnapshot:
    """A recorded metagraph as the service's own snapshot type."""
    graph = load_json(name)
    return MetagraphSnapshot(
        netuid=graph["netuid"],
        name=graph["name"],
        block=graph["block"],
        tempo=graph["tempo"],
        owner_coldkey=graph["owner_coldkey"],
        owner_hotkey=graph["owner_hotkey"],
        price=graph["price"],
        neurons=tuple(
            NeuronRow(
                uid=n["uid"],
                hotkey=n["hotkey"],
                coldkey=n["coldkey"],
                validator_permit=n["validator_permit"],
                incentive=n["incentive"],
                dividends=n["dividends"],
                alpha_stake_rao=n["alpha_stake_rao"],
                tao_stake_rao=n["tao_stake_rao"],
                total_stake_rao=n["total_stake_rao"],
            )
            for n in graph["neurons"]
        ),
    )


def load_subnet_rows() -> list[SubnetRow]:
    return [
        SubnetRow(
            netuid=s["netuid"],
            name=s["name"],
            owner=s["owner"],
            tempo=s["tempo"],
            neurons=s["neuron_count"],
        )
        for s in load_json("subnets.json")["subnets"]
    ]


class FakeReader:
    """Stands in for the chain. Serves the recordings and counts every call."""

    network = "finney"

    def __init__(self) -> None:
        self.calls: list[str] = []
        self.down: str | None = None
        self.closed = False
        self._snapshots = {
            64: load_snapshot("metagraph_sn64.json"),
            0: load_snapshot("metagraph_sn0.json"),
        }

    def _record(self, call: str) -> None:
        self.calls.append(call)
        if self.down:
            raise ChainUnavailable(self.down)

    async def head_block(self) -> int:
        self._record("head_block")
        return 9_688_647

    async def list_subnets(self) -> list[SubnetRow]:
        self._record("list_subnets")
        return load_subnet_rows()

    async def metagraph(self, netuid: int) -> MetagraphSnapshot | None:
        self._record(f"metagraph({netuid})")
        return self._snapshots.get(netuid)

    async def close(self) -> None:
        self.closed = True
