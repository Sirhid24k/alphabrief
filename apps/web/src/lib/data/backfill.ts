/**
 * Backfill: daily history per subnet, so charts are not empty on day one.
 *
 * Two phases, cheapest and most useful first:
 *   A. Pool history (price, market cap, TAO in pool) for every chosen subnet,
 *      up to 20 subnets per request. Written as soon as each batch arrives.
 *   B. Emission history, one request per subnet, largest market cap first.
 *      Each subnet's rows are rewritten with `emission_share` as it arrives.
 *
 * The Taostats client holds every request to the plan's per-minute limit, so
 * on the Free plan (5 a minute) all subnets take about 35 minutes. The run can
 * be stopped and started again: rows are upserted, never duplicated.
 */

import { syncSubnets } from "./ingest";
import type { SubnetStore } from "./store";
import { POOL_HISTORY_MAX_NETUIDS, type TaostatsClient } from "./taostats";
import { mapHistory, subnetEmissionRao, type SnapshotRow, type SubnetLatest } from "./taostats-mapping";
import type { TaostatsPool, TaostatsSubnetHistory } from "./taostats-schemas";

export type BackfillSource = Pick<
  TaostatsClient,
  "listSubnets" | "getPoolHistory" | "getEmissionHistory" | "getBlockEmission"
>;

export interface BackfillOptions {
  source: BackfillSource;
  /** Omit for a dry run: Taostats is read and mapped, nothing is written. */
  store?: SubnetStore;
  /** Days of history. Default 30. */
  days?: number;
  /** Only these netuids. Default: every live subnet. */
  netuids?: readonly number[];
  /** Only the N largest subnets by market cap (Root excluded). */
  top?: number;
  /** Skip phase B. `emission_share` stays null on backfilled rows. */
  skipEmission?: boolean;
  log?: (message: string) => void;
  now?: () => Date;
}

export interface BackfillResult {
  subnets: number;
  snapshots: number;
  /** Subnets whose rows carry `emission_share`. */
  withEmission: number;
  /** Fewest and most daily points any subnet received. */
  minDays: number;
  maxDays: number;
  /**
   * Lowest and highest ratio, over the daily blocks, of the summed subnet
   * emission to the chain's block emission. Near 1 confirms the share maths.
   * Null unless every live subnet was backfilled with emission.
   */
  emissionCheck: { min: number; max: number } | null;
  dryRun: boolean;
  durationMs: number;
}

const TAOSTATS_PAGE_SIZE = 200;

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

function marketCap(entry: SubnetLatest): number {
  return Number(entry.snapshot.market_cap_tao ?? 0);
}

/** Chosen subnets, largest market cap first, so the most watched fill in first. */
export function selectSubnets(
  latest: readonly SubnetLatest[],
  filter: { netuids?: readonly number[]; top?: number },
): SubnetLatest[] {
  const ranked = [...latest].sort((a, b) => marketCap(b) - marketCap(a) || a.subnet.netuid - b.subnet.netuid);
  if (filter.netuids) {
    const wanted = new Set(filter.netuids);
    return ranked.filter((entry) => wanted.has(entry.subnet.netuid));
  }
  if (filter.top !== undefined) {
    return ranked.filter((entry) => entry.subnet.netuid !== 0).slice(0, Math.max(0, filter.top));
  }
  return ranked;
}

/**
 * Drops pool rows older than the subnet's registration. A netuid can be
 * deregistered and reused, and the earlier rows belong to another subnet.
 */
export function sinceRegistration(pools: readonly TaostatsPool[], registeredAt: Map<number, string | null>): TaostatsPool[] {
  return pools.filter((pool) => {
    const registered = registeredAt.get(pool.netuid);
    return !registered || Date.parse(pool.timestamp) >= Date.parse(registered);
  });
}

export async function runBackfill(options: BackfillOptions): Promise<BackfillResult> {
  const { source, store } = options;
  const days = options.days ?? 30;
  const log = options.log ?? (() => undefined);
  const now = options.now ?? (() => new Date());
  const startedAt = now().getTime();

  const latest = await source.listSubnets();
  const chosen = selectSubnets(latest, options);
  if (chosen.length === 0) throw new Error("No subnet matches the selection; nothing to backfill");
  log(`${latest.length} live subnets, backfilling ${chosen.length} over ${days} days`);

  // Snapshots reference subnets, so every live subnet is upserted first.
  if (store) await syncSubnets(store, latest, now());

  const registeredAt = new Map(latest.map(({ subnet }) => [subnet.netuid, subnet.registered_at]));
  const poolsByNetuid = new Map<number, TaostatsPool[]>();
  let snapshots = 0;

  // Phase A. A batch is sized to fit one page: days + 1 rows per subnet.
  const perBatch = Math.max(1, Math.min(POOL_HISTORY_MAX_NETUIDS, Math.floor(TAOSTATS_PAGE_SIZE / (days + 1))));
  const batches = chunk(
    chosen.map((entry) => entry.subnet.netuid),
    perBatch,
  );
  for (const [index, batch] of batches.entries()) {
    const pools = sinceRegistration(await source.getPoolHistory(batch, days), registeredAt);
    for (const pool of pools) {
      const rows = poolsByNetuid.get(pool.netuid);
      if (rows) rows.push(pool);
      else poolsByNetuid.set(pool.netuid, [pool]);
    }
    const rows = mapHistory(pools, [], null);
    if (store) await store.upsertSnapshots(rows);
    snapshots += rows.length;
    log(`pool history ${index + 1}/${batches.length}: ${rows.length} rows`);
  }

  // Phase B.
  let withEmission = 0;
  let emissionCheck: BackfillResult["emissionCheck"] = null;

  if (!options.skipEmission) {
    const blockEmission = await source.getBlockEmission(days);
    if (blockEmission === null) {
      log("TAO block emission changed inside the window (a halving); emission_share is left empty");
    } else {
      const emittedPerBlock = new Map<number, bigint>();

      for (const [index, entry] of chosen.entries()) {
        const { netuid, name } = entry.subnet;
        const emissions: TaostatsSubnetHistory[] = await source.getEmissionHistory(netuid, days);
        for (const row of emissions) {
          emittedPerBlock.set(row.block_number, (emittedPerBlock.get(row.block_number) ?? 0n) + (subnetEmissionRao(row) ?? 0n));
        }

        const rows: SnapshotRow[] = mapHistory(poolsByNetuid.get(netuid) ?? [], emissions, blockEmission);
        if (store) await store.upsertSnapshots(rows);
        if (rows.some((row) => row.emission_share !== null)) withEmission++;
        log(`emission history ${index + 1}/${chosen.length}: SN${netuid}${name ? ` ${name}` : ""}`);
      }

      // The shares of all subnets should add up to the whole block emission.
      if (chosen.length === latest.length && emittedPerBlock.size > 0) {
        const ratios = [...emittedPerBlock.values()].map((sum) => Number(sum) / Number(blockEmission));
        emissionCheck = { min: Math.min(...ratios), max: Math.max(...ratios) };
      }
    }
  }

  const counts = chosen.map((entry) => poolsByNetuid.get(entry.subnet.netuid)?.length ?? 0);

  return {
    subnets: chosen.length,
    snapshots,
    withEmission,
    minDays: Math.min(...counts),
    maxDays: Math.max(...counts),
    emissionCheck,
    dryRun: !store,
    durationMs: now().getTime() - startedAt,
  };
}
