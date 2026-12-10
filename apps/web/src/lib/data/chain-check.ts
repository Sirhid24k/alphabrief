/**
 * What the Chain cross-check card shows: the stored Taostats counts for a
 * subnet beside a fresh read from the chain service, the verdict, and the
 * concentration flags the chain read raises.
 *
 * The Taostats side is the newest stored snapshot, which can be up to a day
 * old, while the chain side is read now. The payload says how far apart the
 * two readings are, and adds a caveat when a count differs and time alone
 * could explain it.
 *
 * Pure: no network, and the clock is passed in.
 */

import { flags, type Flag } from "../metrics";
import type { ChainResult, ChainSubnetSummary } from "./chain";
import { crossCheck, type CrossCheck } from "./cross-check";
import type { SubnetDetail } from "./explorer";

export interface ChainCheckPayload {
  netuid: number;
  /** What Taostats reported, from the stored snapshot. Null when nothing is stored for this subnet. */
  taostats: {
    validators: number | null;
    miners: number | null;
    owner: string | null;
    /** When the counts were read. Null when no stored snapshot has counts. */
    takenAt: string | null;
  } | null;
  chain: ChainResult<ChainSubnetSummary>;
  check: CrossCheck;
  /** Flags from the chain's concentration figures. Empty when the chain could not be read. */
  flags: Flag[];
  /** Hours between the Taostats reading and this check. */
  taostatsAgeHours: number | null;
  /** Set when a count differs and the Taostats reading is old enough for time to explain part of it. */
  caveat: string | null;
  checkedAt: string;
}

/**
 * Neuron counts can change every epoch (360 blocks, about 72 minutes), so a
 * Taostats reading older than this is not a like-for-like comparison.
 */
export const STALE_AFTER_HOURS = 2;

const HOUR_MS = 3_600_000;

export function buildChainCheck(
  netuid: number,
  detail: Pick<SubnetDetail, "subnet" | "counts"> | null,
  chain: ChainResult<ChainSubnetSummary>,
  now: Date,
): ChainCheckPayload {
  const taostats = detail
    ? {
        validators: detail.counts?.validators ?? null,
        miners: detail.counts?.miners ?? null,
        owner: detail.subnet.owner_ss58,
        takenAt: detail.counts?.takenAt ?? null,
      }
    : null;

  const check = crossCheck(
    detail
      ? { subnet: detail.subnet, snapshot: { validators: taostats?.validators ?? null, miners: taostats?.miners ?? null } }
      : null,
    chain,
  );

  const takenAt = taostats?.takenAt ? Date.parse(taostats.takenAt) : Number.NaN;
  const taostatsAgeHours = Number.isNaN(takenAt) ? null : Math.max(0, (now.getTime() - takenAt) / HOUR_MS);

  const countDiffers = check.validators === "mismatch" || check.miners === "mismatch";
  const caveat =
    countDiffers && taostatsAgeHours !== null && taostatsAgeHours > STALE_AFTER_HOURS
      ? `The Taostats counts were read ${Math.round(taostatsAgeHours)} hours before the chain was. Counts can change every epoch (about 72 minutes), so part of this difference may be time, not disagreement.`
      : null;

  return {
    netuid,
    taostats,
    chain,
    check,
    flags:
      chain.status === "ok"
        ? flags({ hhiStake: chain.data.hhi_stake, hhiIncentive: chain.data.hhi_incentive })
        : [],
    taostatsAgeHours,
    caveat,
    checkedAt: now.toISOString(),
  };
}
