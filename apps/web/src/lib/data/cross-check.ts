/**
 * Cross-check: do Taostats and our own chain read agree about a subnet?
 *
 * The two sources are independent. Taostats indexes the chain into its own
 * database; the chain service asks a Finney node directly through the
 * bittensor SDK. When they agree, a brief can state a figure with more
 * confidence. When they disagree, the brief says so instead of picking one.
 *
 * Pure: no network and no clock.
 */

import type { ChainResult, ChainSubnetSummary } from "./chain";

export type CheckStatus = "match" | "mismatch" | "unavailable";

export interface CrossCheck {
  /** Neurons with non-zero dividends, counted by both sources. */
  validators: CheckStatus;
  /** Neurons with non-zero incentive, counted by both sources. */
  miners: CheckStatus;
  /** Owner coldkey. */
  owner: CheckStatus;
  /** "mismatch" if any check is; else "match" if any check is; else "unavailable". */
  overall: CheckStatus;
  /** One plain sentence per check, ready to show next to the figures. */
  notes: string[];
}

/**
 * The Taostats facts the cross-check compares. A `SubnetLatest` straight from
 * the Taostats client satisfies this, and so does a subnet row with a stored
 * snapshot's counts.
 */
export interface TaostatsFacts {
  subnet: { netuid: number; owner_ss58: string | null };
  snapshot: { validators: number | null; miners: number | null };
}

export interface CrossCheckOptions {
  /**
   * How far two counts may differ and still match. The sources read different
   * blocks, and one epoch can move a neuron in or out of the paid set.
   * Default 1.
   */
  countTolerance?: number;
}

function compareCounts(
  label: string,
  taostats: number | null,
  chain: number,
  tolerance: number,
  notes: string[],
): CheckStatus {
  if (taostats === null) {
    notes.push(`${label}: Taostats has no figure; the chain shows ${chain}.`);
    return "unavailable";
  }
  const difference = Math.abs(taostats - chain);
  if (difference === 0) {
    notes.push(`${label}: Taostats and the chain both show ${chain}.`);
    return "match";
  }
  if (difference <= tolerance) {
    notes.push(
      `${label}: Taostats shows ${taostats} and the chain shows ${chain}. A difference of ${difference} is expected, because the two were read at different blocks.`,
    );
    return "match";
  }
  notes.push(`${label}: Taostats shows ${taostats} but the chain shows ${chain}.`);
  return "mismatch";
}

function compareOwner(taostats: string | null, chain: string | null, notes: string[]): CheckStatus {
  if (!taostats || !chain) {
    notes.push("Owner: one of the two sources has no owner for this subnet.");
    return "unavailable";
  }
  if (taostats === chain) {
    notes.push("Owner: Taostats and the chain name the same owner address.");
    return "match";
  }
  notes.push(`Owner: Taostats names ${taostats} but the chain names ${chain}.`);
  return "mismatch";
}

function overallOf(statuses: CheckStatus[]): CheckStatus {
  if (statuses.includes("mismatch")) return "mismatch";
  return statuses.includes("match") ? "match" : "unavailable";
}

/**
 * Compares what Taostats reported for a subnet with what the chain service
 * read. Either side may be missing; the result then says "unavailable" and
 * why, and never guesses.
 */
export function crossCheck(
  taostats: TaostatsFacts | null,
  chain: ChainResult<ChainSubnetSummary>,
  options: CrossCheckOptions = {},
): CrossCheck {
  const none: Omit<CrossCheck, "notes"> = {
    validators: "unavailable",
    miners: "unavailable",
    owner: "unavailable",
    overall: "unavailable",
  };

  if (chain.status === "unavailable") {
    return { ...none, notes: [`No chain cross-check: ${chain.reason}`] };
  }
  if (chain.status === "not_found") {
    // Taostats lists a subnet the chain does not have: that is a disagreement.
    const disagrees = taostats !== null;
    return {
      ...none,
      overall: disagrees ? "mismatch" : "unavailable",
      notes: [
        disagrees
          ? `Taostats lists this subnet but the chain does not: ${chain.reason}`
          : `The chain has no such subnet: ${chain.reason}`,
      ],
    };
  }
  if (taostats === null) {
    return { ...none, notes: ["No chain cross-check: Taostats returned nothing to compare against."] };
  }
  if (taostats.subnet.netuid !== chain.data.netuid) {
    throw new Error(
      `crossCheck was given two different subnets: Taostats ${taostats.subnet.netuid}, chain ${chain.data.netuid}`,
    );
  }

  const tolerance = options.countTolerance ?? 1;
  const notes: string[] = [];
  const validators = compareCounts("Validators", taostats.snapshot.validators, chain.data.validators, tolerance, notes);
  const miners = compareCounts("Miners", taostats.snapshot.miners, chain.data.miners, tolerance, notes);
  const owner = compareOwner(taostats.subnet.owner_ss58, chain.data.owner, notes);

  return { validators, miners, owner, overall: overallOf([validators, miners, owner]), notes };
}
