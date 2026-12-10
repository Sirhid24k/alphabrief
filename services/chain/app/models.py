"""Response shapes of the chain service."""

from pydantic import BaseModel, Field


class Health(BaseModel):
    """Always answered with HTTP 200 while the process is up.

    `ok` says whether the chain answered. When it did not, `block` is null and
    `reason` says why. The status stays 200 so a hosting platform does not
    restart a healthy process because the public RPC is having a bad minute.
    """

    ok: bool
    network: str
    block: int | None
    reason: str | None = None


class SubnetListing(BaseModel):
    netuid: int
    name: str | None = Field(description="Name the owner published on chain, if any.")
    owner: str | None = Field(description="Owner coldkey (SS58). Root has none.")
    tempo: int = Field(description="Blocks per epoch.")
    neurons: int = Field(description="Registered neurons.")


class SubnetSummary(BaseModel):
    netuid: int
    name: str | None
    network: str
    block: int = Field(description="Block the metagraph was read at.")
    tempo: int
    owner: str | None = Field(description="Owner coldkey (SS58).")
    owner_hotkey: str | None

    neurons: int = Field(description="Registered neurons (occupied UIDs).")
    validators: int = Field(
        description="Neurons with non-zero dividends: validators being paid this epoch."
    )
    validator_permits: int = Field(description="Neurons holding a validator permit.")
    miners: int = Field(description="Neurons with non-zero incentive: miners being paid.")
    miner_coldkeys: int = Field(description="Distinct coldkeys behind those miners.")

    alpha_price_tao: float | None = Field(description="Pool spot price, TAO per alpha.")
    alpha_stake: float = Field(description="Alpha staked to the registered hotkeys.")
    root_tao_stake: float = Field(
        description="Root TAO backing the registered hotkeys. It backs them on every subnet."
    )
    total_stake_tao: float | None = Field(
        description="alpha_stake valued in TAO at the spot price. Root TAO is not included."
    )

    top10_validator_stake_share: float | None = Field(
        description="Share of validator stake weight held by the 10 largest permit holders."
    )
    hhi_stake: float | None = Field(
        description="HHI (0 to 1) of stake weight across validator-permit holders."
    )
    hhi_incentive: float | None = Field(description="HHI (0 to 1) of incentive across hotkeys.")
    hhi_incentive_by_coldkey: float | None = Field(
        description="HHI (0 to 1) of incentive after grouping hotkeys by their coldkey."
    )


class ErrorBody(BaseModel):
    error: str
    reason: str
    network: str | None = None
