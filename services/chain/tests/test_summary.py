from dataclasses import replace

import pytest

from app.summary import MetagraphSnapshot, NeuronRow, summarize
from tests.helpers import load_snapshot


def neuron(uid: int, **fields: object) -> NeuronRow:
    defaults: dict[str, object] = {
        "hotkey": f"hot{uid}",
        "coldkey": f"cold{uid}",
        "validator_permit": False,
        "incentive": 0.0,
        "dividends": 0.0,
        "alpha_stake_rao": 0,
        "tao_stake_rao": 0,
        "total_stake_rao": 0,
    }
    return NeuronRow(uid=uid, **{**defaults, **fields})  # type: ignore[arg-type]


def snapshot(*neurons: NeuronRow, netuid: int = 7, price: float | None = 0.5) -> MetagraphSnapshot:
    return MetagraphSnapshot(
        netuid=netuid,
        name="Test",
        block=100,
        tempo=360,
        owner_coldkey="owner-cold",
        owner_hotkey="owner-hot",
        price=price,
        neurons=neurons,
    )


class TestRecordedChutes:
    """SN64 as recorded from Finney at block 9,688,648."""

    summary = summarize(load_snapshot("metagraph_sn64.json"), "finney")

    def test_identity(self) -> None:
        assert self.summary.netuid == 64
        assert self.summary.name == "Chutes"
        assert self.summary.network == "finney"
        assert self.summary.block == 9_688_648
        assert self.summary.tempo == 360
        assert self.summary.owner == "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9"
        assert self.summary.owner_hotkey == "5CS3g6nVJM6ouns8n9buN9CzFf2C1YDHVcVGRcxoirKs2xbV"

    def test_counts_match_what_taostats_reported_the_same_day(self) -> None:
        # Taostats: active_keys 256, active_validators 14, active_miners 15.
        assert self.summary.neurons == 256
        assert self.summary.validators == 14
        assert self.summary.miners == 15
        assert self.summary.validator_permits == 22
        assert self.summary.miner_coldkeys == 15

    def test_stake(self) -> None:
        assert self.summary.alpha_price_tao == pytest.approx(0.057327037199518725)
        assert self.summary.alpha_stake == pytest.approx(2_712_433.47845638)
        assert self.summary.root_tao_stake == pytest.approx(5_570_406.501421146)
        assert self.summary.total_stake_tao == pytest.approx(
            2_712_433.47845638 * 0.057327037199518725
        )

    def test_concentration(self) -> None:
        assert self.summary.top10_validator_stake_share == pytest.approx(0.9885784735666645)
        assert self.summary.hhi_stake == pytest.approx(0.22199967563717696)
        assert self.summary.hhi_incentive == pytest.approx(0.10021645804442009)
        assert self.summary.hhi_incentive_by_coldkey == pytest.approx(0.10021645804442009)


class TestRecordedRoot:
    summary = summarize(load_snapshot("metagraph_sn0.json"), "finney")

    def test_counts(self) -> None:
        assert self.summary.neurons == 64
        assert self.summary.validators == 8
        assert self.summary.validator_permits == 48

    def test_root_stake_is_tao_so_its_price_is_one(self) -> None:
        # The pool ratio the chain reports for Root (4.44 here) is not a price.
        assert self.summary.alpha_price_tao == 1.0
        assert self.summary.total_stake_tao == pytest.approx(self.summary.alpha_stake)
        assert self.summary.alpha_stake == pytest.approx(5_618_119.006522357)


class TestRules:
    def test_a_validator_is_a_neuron_with_dividends(self) -> None:
        result = summarize(
            snapshot(
                neuron(0, validator_permit=True, dividends=0.6),
                neuron(1, validator_permit=True, dividends=0.0),
                neuron(2, validator_permit=False, dividends=0.4),
            ),
            "finney",
        )
        assert result.validators == 2
        assert result.validator_permits == 2

    def test_a_miner_is_a_neuron_with_incentive(self) -> None:
        result = summarize(
            snapshot(neuron(0, incentive=0.7), neuron(1, incentive=0.3), neuron(2)), "finney"
        )
        assert result.miners == 2
        assert result.neurons == 3

    def test_stake_concentration_uses_permit_holders_only(self) -> None:
        result = summarize(
            snapshot(
                neuron(0, validator_permit=True, total_stake_rao=600),
                neuron(1, validator_permit=True, total_stake_rao=400),
                # A large holder without a permit has no say in consensus.
                neuron(2, validator_permit=False, total_stake_rao=10_000),
            ),
            "finney",
        )
        assert result.hhi_stake == pytest.approx(0.52)
        assert result.top10_validator_stake_share == 1.0

    def test_top10_share_with_more_than_ten_validators(self) -> None:
        neurons = [neuron(uid, validator_permit=True, total_stake_rao=100) for uid in range(20)]
        result = summarize(snapshot(*neurons), "finney")
        assert result.top10_validator_stake_share == pytest.approx(0.5)
        assert result.hhi_stake == pytest.approx(0.05)

    def test_one_coldkey_behind_many_miners_shows_up(self) -> None:
        result = summarize(
            snapshot(
                neuron(0, coldkey="whale", incentive=0.25),
                neuron(1, coldkey="whale", incentive=0.25),
                neuron(2, coldkey="whale", incentive=0.25),
                neuron(3, coldkey="solo", incentive=0.25),
            ),
            "finney",
        )
        assert result.miners == 4
        assert result.miner_coldkeys == 2
        assert result.hhi_incentive == pytest.approx(0.25)
        # 0.75 squared plus 0.25 squared.
        assert result.hhi_incentive_by_coldkey == pytest.approx(0.625)

    def test_stake_is_converted_from_rao_and_valued_at_the_spot_price(self) -> None:
        result = summarize(
            snapshot(
                neuron(0, alpha_stake_rao=3_000_000_000, tao_stake_rao=1_500_000_000),
                neuron(1, alpha_stake_rao=1_000_000_000),
                price=0.25,
            ),
            "finney",
        )
        assert result.alpha_stake == 4.0
        assert result.root_tao_stake == 1.5
        assert result.total_stake_tao == 1.0

    def test_no_price_means_no_tao_value(self) -> None:
        result = summarize(snapshot(neuron(0, alpha_stake_rao=10**9), price=None), "finney")
        assert result.alpha_price_tao is None
        assert result.total_stake_tao is None
        assert result.alpha_stake == 1.0

    def test_an_empty_subnet_is_unmeasured_not_zero(self) -> None:
        result = summarize(snapshot(), "finney")
        assert result.neurons == 0
        assert result.validators == 0
        assert result.miners == 0
        assert result.top10_validator_stake_share is None
        assert result.hhi_stake is None
        assert result.hhi_incentive is None
        assert result.hhi_incentive_by_coldkey is None

    def test_blank_names_and_owners_become_null(self) -> None:
        blank = replace(snapshot(neuron(0)), name="", owner_coldkey="", owner_hotkey=None)
        result = summarize(blank, "test")
        assert result.name is None
        assert result.owner is None
        assert result.owner_hotkey is None
        assert result.network == "test"
