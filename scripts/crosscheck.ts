/**
 * Cross-check one subnet: what Taostats reports against what the chain
 * service reads from Finney with the bittensor SDK.
 *
 *   pnpm crosscheck            SN64
 *   pnpm crosscheck 13         another subnet
 *
 * Needs TAOSTATS_API_KEY and CHAIN_SERVICE_URL in apps/web/.env.local. For a
 * local chain service, set CHAIN_SERVICE_URL=http://localhost:8001 and start
 * it first (see services/chain/dev-wsl.sh or the Dockerfile).
 * Uses 4 Taostats requests.
 */

import { chain } from "../apps/web/src/lib/data/chain";
import { crossCheck } from "../apps/web/src/lib/data/cross-check";
import { taostats } from "../apps/web/src/lib/data/taostats";
import { fail, loadEnv } from "./lib/env";

async function main(): Promise<void> {
  loadEnv();
  const netuid = Number(process.argv[2] ?? 64);
  if (!Number.isInteger(netuid) || netuid < 0) throw new Error("The subnet must be a whole number, such as 64");

  const [fromTaostats, fromChain] = await Promise.all([
    taostats().getSubnetLatest(netuid),
    chain().getSubnetSummary(netuid),
  ]);

  console.log(`Subnet ${netuid}${fromTaostats?.subnet.name ? ` (${fromTaostats.subnet.name})` : ""}`);
  if (fromTaostats) {
    const { snapshot, subnet } = fromTaostats;
    console.log(`  Taostats: ${snapshot.validators} validators, ${snapshot.miners} miners, owner ${subnet.owner_ss58}`);
  } else {
    console.log("  Taostats: no such subnet");
  }
  if (fromChain.status === "ok") {
    const { data } = fromChain;
    console.log(`  Chain:    ${data.validators} validators, ${data.miners} miners, owner ${data.owner} (block ${data.block})`);
    const percent = (value: number | null) => (value === null ? "n/a" : `${(value * 100).toFixed(1)}%`);
    console.log(`  Top 10 validators hold ${percent(data.top10_validator_stake_share)} of validator stake weight`);
    console.log(`  HHI: stake ${data.hhi_stake?.toFixed(3) ?? "n/a"}, incentive ${data.hhi_incentive?.toFixed(3) ?? "n/a"}`);
  } else {
    console.log(`  Chain:    ${fromChain.status}: ${fromChain.reason}`);
  }

  const result = crossCheck(fromTaostats, fromChain);
  console.log(`\nCross-check: ${result.overall}`);
  for (const note of result.notes) console.log(`  - ${note}`);
}

main().catch(fail);
