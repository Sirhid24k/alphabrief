"""Turns one metagraph read into the summary a brief shows. Pure: no I/O.

The plain dataclasses below are the service's own view of chain data. The SDK
adapter in `chain.py` fills them, and tests fill them from recorded fixtures,
so nothing here depends on the bittensor package.
"""

from collections import defaultdict
from dataclasses import dataclass

from .metrics import hhi, top_share
from .models import SubnetSummary

RAO_PER_UNIT = 1_000_000_000
ROOT_NETUID = 0


@dataclass(frozen=True)
class NeuronRow:
    uid: int
    hotkey: str
    coldkey: str
    validator_permit: bool
    incentive: float
    dividends: float
    # Alpha staked to the hotkey on this subnet.
    alpha_stake_rao: int
    # Root TAO backing the hotkey.
    tao_stake_rao: int
    # Stake weight the consensus uses: alpha plus weighted root TAO, in alpha units.
    total_stake_rao: int


@dataclass(frozen=True)
class MetagraphSnapshot:
    netuid: int
    name: str | None
    block: int
    tempo: int
    owner_coldkey: str | None
    owner_hotkey: str | None
    # Pool spot price, TAO per alpha.
    price: float | None
    neurons: tuple[NeuronRow, ...]


@dataclass(frozen=True)
class SubnetRow:
    netuid: int
    name: str | None
    owner: str | None
    tempo: int
    neurons: int


def summarize(snapshot: MetagraphSnapshot, network: str) -> SubnetSummary:
    neurons = snapshot.neurons
    permit_holders = [n for n in neurons if n.validator_permit]
    miners = [n for n in neurons if n.incentive > 0]

    incentive_by_coldkey: dict[str, float] = defaultdict(float)
    for neuron in miners:
        incentive_by_coldkey[neuron.coldkey] += neuron.incentive

    alpha_stake = sum(n.alpha_stake_rao for n in neurons) / RAO_PER_UNIT
    # On Root the staked token is TAO itself, so the price is 1 by definition.
    price = 1.0 if snapshot.netuid == ROOT_NETUID else snapshot.price
    validator_weights = [n.total_stake_rao for n in permit_holders]

    return SubnetSummary(
        netuid=snapshot.netuid,
        name=snapshot.name or None,
        network=network,
        block=snapshot.block,
        tempo=snapshot.tempo,
        owner=snapshot.owner_coldkey or None,
        owner_hotkey=snapshot.owner_hotkey or None,
        neurons=len(neurons),
        validators=sum(1 for n in neurons if n.dividends > 0),
        validator_permits=len(permit_holders),
        miners=len(miners),
        miner_coldkeys=len(incentive_by_coldkey),
        alpha_price_tao=price,
        alpha_stake=alpha_stake,
        root_tao_stake=sum(n.tao_stake_rao for n in neurons) / RAO_PER_UNIT,
        total_stake_tao=None if price is None else alpha_stake * price,
        top10_validator_stake_share=top_share(validator_weights, 10),
        hhi_stake=hhi(validator_weights),
        hhi_incentive=hhi(n.incentive for n in neurons),
        hhi_incentive_by_coldkey=hhi(incentive_by_coldkey.values()),
    )
