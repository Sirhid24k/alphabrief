/**
 * Shapes rows of `subnets` and `snapshots` into what the explorer and the
 * subnet page show: one row per subnet with its latest figures, its 7-day
 * change and its flags; and one subnet's 30-day daily series.
 *
 * Two rules from the data hold everywhere in here:
 *   - A netuid can be registered again by another team. Snapshots taken before
 *     `registered_at` belong to the previous subnet in that slot and are dropped.
 *   - A missing figure stays missing (null). It is never turned into zero, and a
 *     24-hour figure is never carried forward from an earlier day.
 *
 * Pure: no network, and the clock is passed in.
 */

import { daysBetween } from "../format";
import { flags, pctChange, type Flag } from "../metrics";
import { categoryOf } from "./categories";

/** The columns of `public.subnets` the UI reads. */
export interface SubnetRecord {
  netuid: number;
  name: string | null;
  symbol: string | null;
  owner_ss58: string | null;
  registered_at: string | null;
  github_url: string | null;
  website: string | null;
  x_handle: string | null;
  category: string | null;
}

/** The columns of `public.snapshots` the UI reads. PostgREST returns `numeric` as a JSON number. */
export interface SnapshotPoint {
  netuid: number;
  taken_at: string;
  emission_share: number | null;
  alpha_price_tao: number | null;
  market_cap_tao: number | null;
  net_flow_tao_24h: number | null;
  tao_in_pool: number | null;
  validators: number | null;
  miners: number | null;
}

/** One UTC day of a subnet's figures: for each column, the day's last reading that had one. */
export interface DailyPoint {
  /** UTC date, `YYYY-MM-DD`. */
  date: string;
  emissionShare: number | null;
  alphaPriceTao: number | null;
  marketCapTao: number | null;
  netFlowTao24h: number | null;
  taoInPool: number | null;
  validators: number | null;
  miners: number | null;
}

export type DailyMetric = Exclude<keyof DailyPoint, "date">;

export interface ExplorerRow {
  netuid: number;
  name: string | null;
  symbol: string | null;
  category: string | null;
  /** Fraction of all TAO emission, 0 to 1. */
  emissionShare: number | null;
  /** Change in emission share over 7 days, as a fraction. */
  emissionShareChange7d: number | null;
  netFlowTao24h: number | null;
  marketCapTao: number | null;
  alphaPriceTao: number | null;
  validators: number | null;
  miners: number | null;
  /** Emission share per day, oldest first, for the sparkline. Days with no reading are left out. */
  spark: number[];
  flags: Flag[];
  ageDays: number | null;
}

export interface ExplorerSummary {
  subnets: number;
  /** When the newest snapshot was taken. */
  asOf: string | null;
  /** Share of all emission that goes to the 10 subnets with the most. */
  top10EmissionShare: number | null;
  /** Subnets whose pool lost TAO over the last 24 hours, out of `netFlowKnown`. */
  netOutflow24h: number;
  netFlowKnown: number;
  registeredLast30d: number;
}

export interface ExplorerData {
  rows: ExplorerRow[];
  summary: ExplorerSummary;
}

export interface SubnetDetail {
  subnet: SubnetRecord;
  description: string | null;
  category: string | null;
  /** When the newest snapshot of this subnet was taken. */
  asOf: string | null;
  ageDays: number | null;
  /** The newest day, with validator and miner counts filled from the newest reading that has them. */
  latest: DailyPoint | null;
  /** Up to `HISTORY_DAYS` days, oldest first, none from before the registration. */
  daily: DailyPoint[];
  change7d: Record<"emissionShare" | "alphaPriceTao" | "marketCapTao" | "taoInPool", number | null>;
  flags: Flag[];
  /** The newest Taostats reading that has neuron counts: what the chain cross-check compares against. */
  counts: { validators: number | null; miners: number | null; takenAt: string } | null;
}

/** Days of history on the subnet page. */
export const HISTORY_DAYS = 30;
/** Days of history a table row needs: today, 7 days back, and one spare for a missed day. */
export const EXPLORER_WINDOW_DAYS = 9;

const DAY_MS = 86_400_000;

function utcDate(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/** `date` moved by `days`, both as `YYYY-MM-DD`. */
export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Drops the snapshots taken before the subnet's current registration. */
export function sinceRegistration<T extends { taken_at: string }>(snapshots: readonly T[], registeredAt: string | null): T[] {
  const start = registeredAt ? Date.parse(registeredAt) : Number.NaN;
  if (Number.isNaN(start)) return [...snapshots];
  return snapshots.filter((snapshot) => Date.parse(snapshot.taken_at) >= start);
}

/**
 * One point per UTC day, oldest first. A day with several snapshots (a
 * backfilled row and one or two ingests) keeps, column by column, the last
 * reading that is not null.
 */
export function toDailyPoints(snapshots: readonly SnapshotPoint[]): DailyPoint[] {
  const ordered = [...snapshots].sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at));
  const days = new Map<string, DailyPoint>();

  for (const snapshot of ordered) {
    const date = utcDate(snapshot.taken_at);
    const day = days.get(date) ?? {
      date,
      emissionShare: null,
      alphaPriceTao: null,
      marketCapTao: null,
      netFlowTao24h: null,
      taoInPool: null,
      validators: null,
      miners: null,
    };
    day.emissionShare = snapshot.emission_share ?? day.emissionShare;
    day.alphaPriceTao = snapshot.alpha_price_tao ?? day.alphaPriceTao;
    day.marketCapTao = snapshot.market_cap_tao ?? day.marketCapTao;
    day.netFlowTao24h = snapshot.net_flow_tao_24h ?? day.netFlowTao24h;
    day.taoInPool = snapshot.tao_in_pool ?? day.taoInPool;
    day.validators = snapshot.validators ?? day.validators;
    day.miners = snapshot.miners ?? day.miners;
    days.set(date, day);
  }

  return [...days.values()];
}

/**
 * One metric as it stood `days` before the newest day. If that exact day is
 * missing, the day before it is used, then the day after. Null when none of
 * the three has a reading.
 */
export function valueDaysAgo(daily: readonly DailyPoint[], metric: DailyMetric, days: number): number | null {
  const latest = daily[daily.length - 1];
  if (!latest) return null;

  const byDate = new Map(daily.map((point) => [point.date, point]));
  const target = shiftDate(latest.date, -days);
  for (const date of [target, shiftDate(target, -1), shiftDate(target, 1)]) {
    const value = byDate.get(date)?.[metric];
    if (value !== null && value !== undefined) return value;
  }
  return null;
}

/**
 * Change in one metric from `days` ago to the newest day, as a fraction.
 * Null when the newest day or the earlier day has no reading.
 */
export function changeOver(daily: readonly DailyPoint[], metric: DailyMetric, days: number): number | null {
  const latest = daily[daily.length - 1];
  return latest ? pctChange(valueDaysAgo(daily, metric, days), latest[metric]) : null;
}

/** The newest reading of a metric, looking back from the newest day. */
function lastKnown(daily: readonly DailyPoint[], metric: DailyMetric): number | null {
  for (let index = daily.length - 1; index >= 0; index -= 1) {
    const value = daily[index][metric];
    if (value !== null) return value;
  }
  return null;
}

/** Net flow for each of the newest `count` calendar days, oldest first. A day with no reading is null. */
function recentNetFlow(daily: readonly DailyPoint[], count: number): Array<number | null> {
  const latest = daily[daily.length - 1];
  if (!latest) return [];
  const byDate = new Map(daily.map((point) => [point.date, point.netFlowTao24h]));
  return Array.from({ length: count }, (_, index) => byDate.get(shiftDate(latest.date, index - count + 1)) ?? null);
}

function groupByNetuid<T extends { netuid: number }>(rows: readonly T[]): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const row of rows) {
    const group = groups.get(row.netuid);
    if (group) group.push(row);
    else groups.set(row.netuid, [row]);
  }
  return groups;
}

/**
 * One explorer row per subnet, ordered by netuid. `descriptions` are the
 * subnets' own on-chain descriptions, used only to match a category.
 */
export function buildExplorer(
  subnets: readonly SubnetRecord[],
  snapshots: readonly SnapshotPoint[],
  descriptions: ReadonlyMap<number, string | null>,
  now: Date,
): ExplorerData {
  const bySubnet = groupByNetuid(snapshots);
  let asOf: string | null = null;

  const rows = [...subnets]
    .sort((a, b) => a.netuid - b.netuid)
    .map((subnet): ExplorerRow => {
      const own = sinceRegistration(bySubnet.get(subnet.netuid) ?? [], subnet.registered_at);
      for (const snapshot of own) {
        if (asOf === null || Date.parse(snapshot.taken_at) > Date.parse(asOf)) asOf = snapshot.taken_at;
      }

      const daily = toDailyPoints(own);
      const latest = daily[daily.length - 1];
      const ageDays = daysBetween(subnet.registered_at, now);
      const emissionShareChange7d = changeOver(daily, "emissionShare", 7);

      return {
        netuid: subnet.netuid,
        name: subnet.name,
        symbol: subnet.symbol,
        category: categoryOf({ ...subnet, description: descriptions.get(subnet.netuid) }),
        emissionShare: latest?.emissionShare ?? null,
        emissionShareChange7d,
        netFlowTao24h: latest?.netFlowTao24h ?? null,
        marketCapTao: latest?.marketCapTao ?? null,
        alphaPriceTao: latest?.alphaPriceTao ?? null,
        validators: lastKnown(daily, "validators"),
        miners: lastKnown(daily, "miners"),
        spark: daily
          .slice(-8)
          .map((point) => point.emissionShare)
          .filter((value): value is number => value !== null),
        flags: flags({
          emissionShareChange7d,
          emissionShare7dAgo: valueDaysAgo(daily, "emissionShare", 7),
          netFlowDaily: recentNetFlow(daily, 3),
          ageDays,
        }),
        ageDays,
      };
    });

  const shares = rows
    .map((row) => row.emissionShare)
    .filter((value): value is number => value !== null)
    .sort((a, b) => b - a);
  const flows = rows.map((row) => row.netFlowTao24h).filter((value): value is number => value !== null);

  return {
    rows,
    summary: {
      subnets: rows.length,
      asOf,
      top10EmissionShare: shares.length > 0 ? shares.slice(0, 10).reduce((sum, share) => sum + share, 0) : null,
      netOutflow24h: flows.filter((flow) => flow < 0).length,
      netFlowKnown: flows.length,
      registeredLast30d: rows.filter((row) => row.ageDays !== null && row.ageDays >= 0 && row.ageDays < 30).length,
    },
  };
}

/** Everything the subnet page shows that comes from Taostats. */
export function buildSubnetDetail(
  subnet: SubnetRecord,
  snapshots: readonly SnapshotPoint[],
  description: string | null,
  now: Date,
): SubnetDetail {
  const own = sinceRegistration(snapshots, subnet.registered_at).sort(
    (a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at),
  );
  const daily = toDailyPoints(own).slice(-HISTORY_DAYS);
  const newest = daily[daily.length - 1];
  const ageDays = daysBetween(subnet.registered_at, now);
  const emissionShareChange7d = changeOver(daily, "emissionShare", 7);

  const counted = [...own].reverse().find((snapshot) => snapshot.validators !== null || snapshot.miners !== null);

  return {
    subnet,
    description: description?.trim() || null,
    category: categoryOf({ ...subnet, description }),
    asOf: own.length > 0 ? own[own.length - 1].taken_at : null,
    ageDays,
    latest: newest
      ? { ...newest, validators: lastKnown(daily, "validators"), miners: lastKnown(daily, "miners") }
      : null,
    daily,
    change7d: {
      emissionShare: emissionShareChange7d,
      alphaPriceTao: changeOver(daily, "alphaPriceTao", 7),
      marketCapTao: changeOver(daily, "marketCapTao", 7),
      taoInPool: changeOver(daily, "taoInPool", 7),
    },
    flags: flags({
      emissionShareChange7d,
      emissionShare7dAgo: valueDaysAgo(daily, "emissionShare", 7),
      netFlowDaily: recentNetFlow(daily, 3),
      ageDays,
    }),
    counts: counted
      ? { validators: counted.validators, miners: counted.miners, takenAt: counted.taken_at }
      : null,
  };
}
