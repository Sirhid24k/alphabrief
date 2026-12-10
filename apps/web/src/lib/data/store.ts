/**
 * The few database operations the ingest and the backfill need, behind an
 * interface so their logic can be tested without a database.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { SnapshotRow, SubnetRow } from "./taostats-mapping";

/** A full row of `public.subnets`, as written by the ingest. */
export interface StoredSubnet extends SubnetRow {
  category: string | null;
  updated_at: string;
}

export interface SubnetStore {
  readSubnets(): Promise<StoredSubnet[]>;
  /** Inserts or replaces by `netuid`. */
  upsertSubnets(rows: readonly StoredSubnet[]): Promise<void>;
  /** Inserts or replaces by `(netuid, taken_at)`, so a repeated run adds nothing. */
  upsertSnapshots(rows: readonly SnapshotRow[]): Promise<void>;
}

/** Rows per request. A daily snapshot carries about 6 kB of raw JSON. */
const SNAPSHOT_CHUNK = 100;

const SUBNET_COLUMNS =
  "netuid, name, symbol, owner_ss58, registered_at, github_url, website, x_handle, category, updated_at";

function chunk<T>(rows: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < rows.length; start += size) chunks.push(rows.slice(start, start + size));
  return chunks;
}

export function createSupabaseStore(db: SupabaseClient): SubnetStore {
  return {
    async readSubnets() {
      const { data, error } = await db.from("subnets").select(SUBNET_COLUMNS).order("netuid");
      if (error) throw new Error(`Reading subnets failed: ${error.message}`);
      return (data ?? []) as StoredSubnet[];
    },

    async upsertSubnets(rows) {
      if (rows.length === 0) return;
      const { error } = await db.from("subnets").upsert([...rows], { onConflict: "netuid" });
      if (error) throw new Error(`Writing subnets failed: ${error.message}`);
    },

    async upsertSnapshots(rows) {
      for (const part of chunk(rows, SNAPSHOT_CHUNK)) {
        const { error } = await db.from("snapshots").upsert(part, { onConflict: "netuid,taken_at" });
        if (error) throw new Error(`Writing snapshots failed: ${error.message}`);
      }
    },
  };
}
