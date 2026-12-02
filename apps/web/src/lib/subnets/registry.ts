/**
 * Subnet registry: the single gateway for every Bittensor subnet call.
 *
 * Every subnet call goes through `track()` so it is measured, costed and written
 * to `usage_events` (CLAUDE.md rule 2). That log powers the Subnet Receipts
 * panel, /stats and /advantage, so an untracked call is an invisible one.
 *
 * Session 05 implements `track()` and `budgetGuard()`. Until then they throw
 * `NotImplementedError`.
 */

/** Thrown by placeholder functions that a later session fills in. */
export class NotImplementedError extends Error {
  readonly feature: string;

  constructor(feature: string) {
    super(`${feature} is not implemented yet`);
    this.name = "NotImplementedError";
    this.feature = feature;
  }
}

export type SubnetKey = "chutes" | "desearch" | "sn13" | "hippius";

export interface SubnetInfo {
  key: SubnetKey;
  /** Display name, as shown in the UI. */
  name: string;
  netuid: number;
  /** The one distinct job this subnet does in AlphaBrief, as a short label. */
  role: string;
  /** That job in one sentence. */
  job: string;
}

/**
 * The four subnets AlphaBrief is built on, in the order the UI lists them.
 * Session 05 adds `docsUrl` once each URL is verified.
 */
export const SUBNETS: readonly SubnetInfo[] = [
  {
    key: "chutes",
    name: "Chutes",
    netuid: 64,
    role: "Reasoning engine",
    job: "Plans the research, extracts claims, and writes verdicts and summaries.",
  },
  {
    key: "desearch",
    name: "Desearch",
    netuid: 22,
    role: "Evidence retrieval",
    job: "Finds the pages and posts that confirm or contradict each claim.",
  },
  {
    key: "sn13",
    name: "Data Universe",
    netuid: 13,
    role: "Social signal",
    job: "Measures post volume and sentiment over time on Reddit and X.",
  },
  {
    key: "hippius",
    name: "Hippius",
    netuid: 75,
    role: "Receipts",
    job: "Stores every report and evidence snapshot by its sha256 hash.",
  },
];

export function getSubnet(key: SubnetKey): SubnetInfo {
  const subnet = SUBNETS.find((s) => s.key === key);
  if (!subnet) throw new Error(`Unknown subnet key: ${key}`);
  return subnet;
}

/** One row of `usage_events`, and one line of a report's Subnet Receipts panel. */
export interface UsageEvent {
  subnet: SubnetKey;
  netuid: number;
  operation: string;
  latency_ms: number;
  units: number;
  est_cost_usd: number;
  ok: boolean;
}

export interface TrackOptions<T> {
  /** Billable units for this call (tokens, searches, posts, bytes). */
  units?: number | ((result: T) => number);
  /** Estimated USD cost from the unit count and the result. */
  priceFn?: (units: number, result: T) => number;
}

/**
 * Wrap a subnet call: measure latency, estimate cost, write a `usage_events`
 * row and attach the event to the in-request receipts collector.
 */
export async function track<T>(
  subnetKey: SubnetKey,
  operation: string,
  fn: () => Promise<T>,
  options?: TrackOptions<T>,
): Promise<T> {
  void fn;
  void options;
  throw new NotImplementedError(`registry.track(${subnetKey}, ${operation})`);
}

/**
 * Refuse new paid calls once today's estimated spend passes
 * `DAILY_SPEND_CAP_USD` (CLAUDE.md rule 7).
 */
export async function budgetGuard(): Promise<void> {
  throw new NotImplementedError("registry.budgetGuard");
}
