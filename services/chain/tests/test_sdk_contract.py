"""Checks the installed bittensor package still has the read API the adapter uses.

No network: nothing here connects. The SDK ships no Windows build, so this
file is skipped there and runs in CI, Docker and WSL.
"""

import dataclasses
import inspect

import pytest

bt = pytest.importorskip("bittensor", reason="bittensor has no Windows build")


def field_names(cls: type) -> set[str]:
    return {field.name for field in dataclasses.fields(cls)}


def test_is_the_major_version_the_adapter_was_written_for() -> None:
    assert int(bt.__version__.split(".")[0]) == 11


def test_client_has_the_calls_the_adapter_makes() -> None:
    client = bt.Client("finney")  # Cold: no socket is opened until connect().
    for name in ("connect", "close", "block", "query_map"):
        assert inspect.iscoroutinefunction(getattr(client, name)), name
    assert inspect.iscoroutinefunction(client.subnets.all)
    assert inspect.iscoroutinefunction(client.subnets.metagraph)
    assert "commitments" in inspect.signature(client.subnets.metagraph).parameters
    # `subnet_names` is resolved through the SDK's read registry.
    assert callable(client.subnets.subnet_names)


def test_finney_is_a_known_network() -> None:
    client = bt.Client("finney")
    assert client.network == "finney"
    assert client.endpoint.startswith("wss://")


def test_subnet_info_has_the_fields_the_listing_reads() -> None:
    assert {"netuid", "tempo", "neuron_count"} <= field_names(bt.SubnetInfo)


def test_metagraph_has_the_fields_the_summary_reads() -> None:
    assert {
        "netuid",
        "name",
        "block",
        "tempo",
        "owner_coldkey",
        "owner_hotkey",
        "price",
        "neurons",
    } <= field_names(bt.Metagraph)
    assert {
        "uid",
        "hotkey",
        "coldkey",
        "validator_permit",
        "incentive",
        "dividends",
        "alpha_stake",
        "tao_stake",
        "total_stake",
    } <= field_names(bt.MetagraphNeuron)


def test_balance_exposes_rao() -> None:
    assert bt.Balance.from_rao(1_500_000_000).rao == 1_500_000_000
