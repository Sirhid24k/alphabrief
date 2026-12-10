# Chain fixtures

Real reads from Finney mainnet, recorded on 2026-12-10 at block 9,688,647 with bittensor 11.3.8. Tests read these files, so no test touches the network.

| File | SDK read | Kept |
| --- | --- | --- |
| `subnets.json` | `client.subnets.all()`, `client.subnets.subnet_names()`, `client.query_map(("SubtensorModule", "SubnetOwner"))` | All 137 subnets: netuid, tempo, neuron count, state, name, owner |
| `metagraph_sn64.json` | `client.subnets.metagraph(64, commitments=False)` | Subnet header and all 256 neurons, with the columns the summary uses |
| `metagraph_sn0.json` | `client.subnets.metagraph(0, commitments=False)` | Root: header and all 64 neurons |

Per neuron: `uid`, `hotkey`, `coldkey`, `active`, `validator_permit`, `incentive`, `dividends` (both 0 to 1), and the three stakes in RAO (`alpha_stake_rao`, `tao_stake_rao`, `total_stake_rao`). Everything here is public chain state. Nothing was edited.
