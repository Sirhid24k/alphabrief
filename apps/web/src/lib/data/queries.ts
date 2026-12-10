/**
 * Reads for the explorer and the subnet page.
 *
 * The database sits behind a small interface (`ExplorerSource`), as the ingest
 * does with `SubnetStore`, so the loading logic is tested without a database.
 *
 * Nothing here throws. A page gets `ok` with data or `unavailable` with a
 * reason it can show, so it still renders when the database is down or not
 * configured (CLAUDE.md rule 4).
 *
 * Why there is no "latest snapshot per subnet" view: PostgREST cannot express
 * `distinct on`, but the explorer needs more than the latest row anyway (the
 * value 7 days back, and the days between for the sparkline). One window of
 * the last 9 days, read in pages, gives all of that without a migration.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { createPublicClient } from "../supabase/public";
import {
  buildExplorer,
  buildSubnetDetail,
  EXPLORER_WINDOW_DAYS,
  HISTORY_DAYS,
  type ExplorerData,
  type SnapshotPoint,
  type SubnetDetail,
  type SubnetRecord,
} from "./explorer";

export type Loaded<T> = { status: "ok"; data: T } | { status: "unavailable"; reason: string };

export interface ExplorerSource {
  subnets(): Promise<SubnetRecord[]>;
  subnet(netuid: number): Promise<SubnetRecord | null>;
  /** When the newest snapshot was taken: of one subnet, or of any. Null when there is none. */
  newestSnapshotAt(netuid?: number): Promise<string | null>;
  /** Snapshots taken at or after `sinceIso`, of one subnet or of all, in any order. */
  snapshotsSince(sinceIso: string, netuid?: number): Promise<SnapshotPoint[]>;
  /** Each subnet's own description, from the identity stored with snapshots since `sinceIso`. */
  descriptionsSince(sinceIso: string, netuid?: number): Promise<Array<{ netuid: number; description: string | null }>>;
}

const SUBNET_COLUMNS = "netuid, name, symbol, owner_ss58, registered_at, github_url, website, x_handle, category";
const SNAPSHOT_COLUMNS =
  "netuid, taken_at, emission_share, alpha_price_tao, market_cap_tao, net_flow_tao_24h, tao_in_pool, validators, miners";

/** Supabase returns at most this many rows per request by default. */
const PAGE_SIZE = 1000;
/** A stop for the paging loop: 20,000 rows is far beyond any window this app reads. */
const MAX_PAGES = 20;

/** Days of ingest rows read for descriptions: enough to survive two missed daily ingests. */
const DESCRIPTION_WINDOW_DAYS = 3;

const DAY_MS = 86_400_000;

/** Midnight UTC, `days` before the day `iso` falls on. */
export function windowStart(iso: string, days: number): string {
  const day = Date.parse(`${new Date(iso).toISOString().slice(0, 10)}T00:00:00Z`);
  return new Date(day - days * DAY_MS).toISOString();
}

export function createSupabaseSource(db: SupabaseClient): ExplorerSource {
  function fail(what: string, message: string): never {
    throw new Error(`Reading ${what} failed: ${message}`);
  }

  return {
    async subnets() {
      const { data, error } = await db.from("subnets").select(SUBNET_COLUMNS).order("netuid");
      if (error) fail("subnets", error.message);
      return (data ?? []) as SubnetRecord[];
    },

    async subnet(netuid) {
      const { data, error } = await db.from("subnets").select(SUBNET_COLUMNS).eq("netuid", netuid).maybeSingle();
      if (error) fail(`subnet ${netuid}`, error.message);
      return (data as SubnetRecord | null) ?? null;
    },

    async newestSnapshotAt(netuid) {
      let query = db.from("snapshots").select("taken_at");
      if (netuid !== undefined) query = query.eq("netuid", netuid);
      const { data, error } = await query.order("taken_at", { ascending: false }).limit(1);
      if (error) fail("the newest snapshot", error.message);
      return (data?.[0]?.taken_at as string | undefined) ?? null;
    },

    async snapshotsSince(sinceIso, netuid) {
      const rows: SnapshotPoint[] = [];
      for (let page = 0; page < MAX_PAGES; page += 1) {
        let query = db.from("snapshots").select(SNAPSHOT_COLUMNS).gte("taken_at", sinceIso);
        if (netuid !== undefined) query = query.eq("netuid", netuid);
        // (taken_at, netuid) is unique, so this order is total: pages neither overlap nor skip.
        const { data, error } = await query
          .order("taken_at", { ascending: false })
          .order("netuid")
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
        if (error) fail("snapshots", error.message);
        rows.push(...((data ?? []) as SnapshotPoint[]));
        if (!data || data.length < PAGE_SIZE) break;
      }
      return rows;
    },

    async descriptionsSince(sinceIso, netuid) {
      let query = db
        .from("snapshots")
        .select("netuid, taken_at, description:raw->identity->>description")
        .gte("taken_at", sinceIso)
        // Only ingest rows carry the identity; backfilled rows have none.
        .not("raw->identity", "is", null);
      if (netuid !== undefined) query = query.eq("netuid", netuid);
      const { data, error } = await query.order("taken_at", { ascending: false }).limit(PAGE_SIZE);
      if (error) fail("subnet descriptions", error.message);
      return (data ?? []) as unknown as Array<{ netuid: number; description: string | null }>;
    },
  };
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const NOT_CONFIGURED =
  "The database is not configured (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are not set).";

/** Newest description per subnet; `rows` arrive newest first. */
function newestDescriptions(
  rows: ReadonlyArray<{ netuid: number; description: string | null }>,
): Map<number, string | null> {
  const result = new Map<number, string | null>();
  for (const row of rows) {
    if (!result.has(row.netuid)) result.set(row.netuid, row.description);
  }
  return result;
}

/**
 * Every subnet with its latest figures. Descriptions are a nicety (they only
 * feed the category), so a failure to read them does not fail the page.
 */
export async function loadExplorer(
  source: ExplorerSource | null = defaultSource(),
  now: Date = new Date(),
): Promise<Loaded<ExplorerData>> {
  if (!source) return { status: "unavailable", reason: NOT_CONFIGURED };
  try {
    const [subnets, newest] = await Promise.all([source.subnets(), source.newestSnapshotAt()]);
    if (newest === null) return { status: "ok", data: buildExplorer(subnets, [], new Map(), now) };

    const [snapshots, descriptions] = await Promise.all([
      source.snapshotsSince(windowStart(newest, EXPLORER_WINDOW_DAYS - 1)),
      source.descriptionsSince(windowStart(newest, DESCRIPTION_WINDOW_DAYS - 1)).catch(() => []),
    ]);
    return { status: "ok", data: buildExplorer(subnets, snapshots, newestDescriptions(descriptions), now) };
  } catch (error) {
    return { status: "unavailable", reason: reasonOf(error) };
  }
}

/** One subnet with 30 days of history. `data` is null when no such subnet is stored. */
export async function loadSubnetDetail(
  netuid: number,
  source: ExplorerSource | null = defaultSource(),
  now: Date = new Date(),
): Promise<Loaded<SubnetDetail | null>> {
  if (!source) return { status: "unavailable", reason: NOT_CONFIGURED };
  try {
    const [subnet, newest] = await Promise.all([source.subnet(netuid), source.newestSnapshotAt(netuid)]);
    if (!subnet) return { status: "ok", data: null };
    if (newest === null) return { status: "ok", data: buildSubnetDetail(subnet, [], null, now) };

    const [snapshots, descriptions] = await Promise.all([
      source.snapshotsSince(windowStart(newest, HISTORY_DAYS - 1), netuid),
      source.descriptionsSince(windowStart(newest, HISTORY_DAYS - 1), netuid).catch(() => []),
    ]);
    const description = descriptions.find((row) => row.description)?.description ?? null;
    return { status: "ok", data: buildSubnetDetail(subnet, snapshots, description, now) };
  } catch (error) {
    return { status: "unavailable", reason: reasonOf(error) };
  }
}

function defaultSource(): ExplorerSource | null {
  const db = createPublicClient();
  return db ? createSupabaseSource(db) : null;
}

/** A netuid from a URL segment: digits only, in the chain's u16 range. Null for anything else. */
export function parseNetuid(segment: string): number | null {
  if (!/^\d{1,5}$/.test(segment)) return null;
  const netuid = Number(segment);
  return netuid <= 65_535 ? netuid : null;
}
