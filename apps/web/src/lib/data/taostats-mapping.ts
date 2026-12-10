/**
 * Pure mapping from Taostats rows to AlphaBrief's `subnets` and `snapshots`
 * columns. No network and no clock in here, so every rule is unit tested.
 *
 * Amounts stay decimal strings end to end. RAO values pass 2^53, and Postgres
 * `numeric` accepts a string, so nothing is rounded on the way in.
 */

import type {
  TaostatsIdentity,
  TaostatsMetrics,
  TaostatsPool,
  TaostatsPoolAggregate,
  TaostatsSubnetHistory,
} from "./taostats-schemas";

/** Columns of `public.subnets` that Taostats can fill. `category` is not one. */
export interface SubnetRow {
  netuid: number;
  name: string | null;
  symbol: string | null;
  owner_ss58: string | null;
  registered_at: string | null;
  github_url: string | null;
  website: string | null;
  x_handle: string | null;
}

/** One row of `public.snapshots`. Numeric columns are decimal strings. */
export interface SnapshotRow {
  netuid: number;
  taken_at: string;
  emission_share: string | null;
  alpha_price_tao: string | null;
  market_cap_tao: string | null;
  net_flow_tao_24h: string | null;
  tao_in_pool: string | null;
  validators: number | null;
  miners: number | null;
  raw: Record<string, unknown>;
}

export interface SubnetLatest {
  subnet: SubnetRow;
  snapshot: SnapshotRow;
}

const RAO_DECIMALS = 9;

/**
 * Moves the decimal point `places` to the left without touching a float.
 * `shiftDecimalLeft("187089335816892", 9)` is `"187089.335816892"`.
 */
export function shiftDecimalLeft(value: string, places: number): string {
  const negative = value.startsWith("-");
  const [intPart, fracPart = ""] = (negative ? value.slice(1) : value).split(".");
  const digits = intPart.padStart(places + 1, "0");
  const whole = digits.slice(0, digits.length - places).replace(/^0+(?=\d)/, "");
  const fraction = (digits.slice(digits.length - places) + fracPart).replace(/0+$/, "");
  const result = fraction ? `${whole}.${fraction}` : whole;
  return negative && /[1-9]/.test(result) ? `-${result}` : result;
}

/** RAO (integer or decimal string) to TAO. 1 TAO = 10^9 RAO. */
export function raoToTao(rao: string): string {
  return shiftDecimalLeft(rao, RAO_DECIMALS);
}

/** `numerator / denominator` as a decimal string with `digits` places, or null when undefined. */
export function ratio(numerator: bigint, denominator: bigint, digits = 12): string | null {
  if (denominator <= 0n || numerator < 0n) return null;
  const scaled = (numerator * 10n ** BigInt(digits)) / denominator;
  return shiftDecimalLeft(scaled.toString(), digits);
}

/**
 * TAO a subnet receives in one block, in RAO: what is injected into its pool
 * (`emission`) plus what the chain spends buying its alpha (`excess_tao`).
 * Null when Taostats has neither figure.
 */
export function subnetEmissionRao(row: { emission: string | null; excess_tao: string | null }): bigint | null {
  if (row.emission === null && row.excess_tao === null) return null;
  return BigInt(row.emission ?? "0") + BigInt(row.excess_tao ?? "0");
}

/** TAO bought minus TAO sold through the pool over 24 hours. Negative means TAO left. */
export function netFlowTao(aggregate: Pick<TaostatsPoolAggregate, "tao_buy_volume_24_hr" | "tao_sell_volume_24_hr">): string {
  const net = BigInt(aggregate.tao_buy_volume_24_hr) - BigInt(aggregate.tao_sell_volume_24_hr);
  return raoToTao(net.toString());
}

/** Trims, adds a missing `https://`, and returns null for anything that is not a web URL. */
export function normalizeUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    // Parsed only to validate. The owner's own spelling of the URL is kept.
    return new URL(candidate).hostname.includes(".") ? candidate : null;
  } catch {
    return null;
  }
}

/** Like `normalizeUrl`, and also accepts the short form `owner/repo`. */
export function normalizeGithubUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^[\w.-]+\/[\w.-]+$/.test(trimmed)) return `https://github.com/${trimmed}`;
  return normalizeUrl(trimmed);
}

/** Paths on x.com that are pages of the site, not accounts. */
const X_RESERVED = new Set(["home", "i", "intent", "share", "search", "hashtag", "explore", "settings", "messages"]);

/**
 * An x.com or twitter.com link and the handle in it. The leading group keeps
 * "dropbox.com/…" from matching as "x.com/…"; the trailing check rejects
 * paths longer than a handle can be (15 characters).
 */
const X_URL =
  /(?:^|[^\w.-])(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_])/gi;

/**
 * The subnet's X handle, without the @. Taken from the identity's `twitter`
 * field, else from an x.com or twitter.com link the owner put in `additional`,
 * `subnet_contact` or `description`. Nothing is guessed from other text.
 */
export function extractXHandle(
  identity: Pick<TaostatsIdentity, "twitter" | "additional" | "subnet_contact" | "description">,
): string | null {
  const direct = identity.twitter?.trim();
  if (direct && /^@?[A-Za-z0-9_]{1,15}$/.test(direct)) return direct.replace(/^@/, "");

  for (const text of [identity.twitter, identity.additional, identity.subnet_contact, identity.description]) {
    if (!text) continue;
    for (const match of text.matchAll(X_URL)) {
      const handle = match[1];
      if (!X_RESERVED.has(handle.toLowerCase())) return handle;
    }
  }
  return null;
}

export interface SubnetSources {
  pool?: TaostatsPool;
  metrics?: TaostatsMetrics;
  identity?: TaostatsIdentity;
  aggregate?: TaostatsPoolAggregate;
}

export function toSubnetRow(netuid: number, sources: SubnetSources): SubnetRow {
  const { pool, metrics, identity } = sources;
  const name = identity?.subnet_name.trim();
  return {
    netuid,
    // Taostats writes "Unknown" for a subnet whose owner set no identity.
    name: name && name !== "Unknown" ? name : null,
    symbol: pool?.symbol || null,
    owner_ss58: metrics?.owner ?? null,
    registered_at: metrics?.registration_timestamp ?? null,
    github_url: normalizeGithubUrl(identity?.github_repo),
    website: normalizeUrl(identity?.subnet_url),
    x_handle: identity ? extractXHandle(identity) : null,
  };
}

/**
 * Builds the snapshot for one subnet. `totalEmissionRao` is the TAO emitted to
 * all subnets in the block the metrics were read at.
 * Returns null when no source carries a timestamp, which means no source at all.
 */
export function toSnapshotRow(
  netuid: number,
  sources: SubnetSources,
  totalEmissionRao: bigint,
): SnapshotRow | null {
  const { pool, metrics, identity, aggregate } = sources;
  const takenAt = pool?.timestamp ?? metrics?.timestamp ?? aggregate?.timestamp;
  if (!takenAt) return null;

  const emission = metrics ? subnetEmissionRao(metrics) : null;

  return {
    netuid,
    taken_at: takenAt,
    emission_share: emission === null ? null : ratio(emission, totalEmissionRao),
    alpha_price_tao: pool?.price ?? null,
    market_cap_tao: pool ? raoToTao(pool.market_cap) : null,
    net_flow_tao_24h: aggregate ? netFlowTao(aggregate) : null,
    tao_in_pool: pool ? raoToTao(pool.tao_in_pool) : null,
    validators: metrics?.active_validators ?? null,
    miners: metrics?.active_miners ?? null,
    raw: {
      pool: pool ?? null,
      metrics: metrics ?? null,
      aggregate: aggregate ?? null,
      identity: identity ?? null,
    },
  };
}

function byNetuid<T extends { netuid: number }>(rows: readonly T[]): Map<number, T> {
  return new Map(rows.map((row) => [row.netuid, row]));
}

/**
 * Joins the four "latest" lists into one subnet row and one snapshot per
 * subnet, ordered by netuid. A subnet missing from one list still gets a row;
 * the columns that list feeds are null.
 */
export function mapLatest(lists: {
  pools: readonly TaostatsPool[];
  metrics: readonly TaostatsMetrics[];
  identities: readonly TaostatsIdentity[];
  aggregates: readonly TaostatsPoolAggregate[];
}): SubnetLatest[] {
  const pools = byNetuid(lists.pools);
  const metrics = byNetuid(lists.metrics);
  const identities = byNetuid(lists.identities);
  const aggregates = byNetuid(lists.aggregates);

  let totalEmissionRao = 0n;
  for (const row of lists.metrics) totalEmissionRao += subnetEmissionRao(row) ?? 0n;

  const netuids = [...new Set([...pools.keys(), ...metrics.keys(), ...identities.keys()])].sort((a, b) => a - b);

  const result: SubnetLatest[] = [];
  for (const netuid of netuids) {
    const sources: SubnetSources = {
      pool: pools.get(netuid),
      metrics: metrics.get(netuid),
      identity: identities.get(netuid),
      aggregate: aggregates.get(netuid),
    };
    const snapshot = toSnapshotRow(netuid, sources, totalEmissionRao);
    // Identity alone carries no timestamp: there is nothing to snapshot yet.
    if (snapshot) result.push({ subnet: toSubnetRow(netuid, sources), snapshot });
  }
  return result;
}

/**
 * Builds daily snapshots from pool history and, where present, emission
 * history at the same block.
 *
 * `blockEmissionRao` is the TAO the chain emitted per block over the window.
 * Pass null when it is unknown or changed inside the window; `emission_share`
 * is then left null instead of being guessed.
 *
 * History has no 24-hour flow and no validator or miner counts, so those
 * columns are null on these rows.
 */
export function mapHistory(
  pools: readonly TaostatsPool[],
  emissions: readonly TaostatsSubnetHistory[],
  blockEmissionRao: bigint | null,
): SnapshotRow[] {
  const emissionAt = new Map(emissions.map((row) => [`${row.netuid}:${row.block_number}`, row]));

  return pools
    .map((pool): SnapshotRow => {
      const history = emissionAt.get(`${pool.netuid}:${pool.block_number}`);
      const emission = history ? subnetEmissionRao(history) : null;
      return {
        netuid: pool.netuid,
        taken_at: pool.timestamp,
        emission_share:
          emission === null || blockEmissionRao === null ? null : ratio(emission, blockEmissionRao),
        alpha_price_tao: pool.price,
        market_cap_tao: raoToTao(pool.market_cap),
        net_flow_tao_24h: null,
        tao_in_pool: raoToTao(pool.tao_in_pool),
        validators: null,
        miners: null,
        raw: { pool, history: history ?? null },
      };
    })
    .sort((a, b) => a.netuid - b.netuid || a.taken_at.localeCompare(b.taken_at));
}
