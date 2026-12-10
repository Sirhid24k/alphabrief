/**
 * Daily ingest: read every live subnet from Taostats, upsert `subnets`, and
 * write one snapshot per subnet. Called by the cron route and by
 * `scripts/ingest.ts`.
 */

import type { StoredSubnet, SubnetStore } from "./store";
import type { SubnetLatest, SubnetRow } from "./taostats-mapping";

export interface IngestSource {
  listSubnets(): Promise<SubnetLatest[]>;
}

export interface IngestOptions {
  source: IngestSource;
  /** Omit for a dry run: Taostats is read and mapped, nothing is written. */
  store?: SubnetStore;
  now?: () => Date;
}

export interface IngestResult {
  subnets: number;
  snapshots: number;
  /** Time of the newest snapshot written, as Taostats reported it. */
  takenAt: string | null;
  dryRun: boolean;
  durationMs: number;
}

const SUBNET_FIELDS = [
  "name",
  "symbol",
  "owner_ss58",
  "registered_at",
  "github_url",
  "website",
  "x_handle",
] as const satisfies readonly (keyof SubnetRow)[];

function sameInstant(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && Date.parse(a) === Date.parse(b);
}

/**
 * Merges what Taostats says now into the row already stored.
 *
 * A value Taostats has wins. Where Taostats has none, the stored value is
 * kept: a later session may fill in a missing GitHub link or X handle, and
 * `category` never comes from Taostats, so a daily run must not erase them.
 *
 * The exception is a netuid whose registration date changed. That slot was
 * deregistered and taken by a new subnet, so nothing of the old one is kept.
 */
export function mergeSubnet(existing: StoredSubnet | undefined, incoming: SubnetRow, updatedAt: string): StoredSubnet {
  const reRegistered =
    existing !== undefined &&
    existing.registered_at !== null &&
    incoming.registered_at !== null &&
    !sameInstant(existing.registered_at, incoming.registered_at);

  if (existing === undefined || reRegistered) {
    return { ...incoming, category: null, updated_at: updatedAt };
  }

  const merged: StoredSubnet = { ...incoming, category: existing.category, updated_at: updatedAt };
  for (const field of SUBNET_FIELDS) {
    if (merged[field] === null) merged[field] = existing[field];
  }
  return merged;
}

/** Upserts `subnets` from a Taostats listing, keeping stored values Taostats lacks. */
export async function syncSubnets(store: SubnetStore, latest: readonly SubnetLatest[], now: Date): Promise<void> {
  const existing = new Map((await store.readSubnets()).map((row) => [row.netuid, row]));
  const updatedAt = now.toISOString();
  await store.upsertSubnets(latest.map(({ subnet }) => mergeSubnet(existing.get(subnet.netuid), subnet, updatedAt)));
}

export async function runIngest(options: IngestOptions): Promise<IngestResult> {
  const now = options.now ?? (() => new Date());
  const startedAt = now().getTime();

  const latest = await options.source.listSubnets();
  if (latest.length === 0) throw new Error("Taostats returned no subnets; nothing was written");

  if (options.store) {
    // Subnets first: snapshots reference them.
    await syncSubnets(options.store, latest, now());
    await options.store.upsertSnapshots(latest.map((entry) => entry.snapshot));
  }

  const takenAt = latest.reduce<string | null>(
    (newest, { snapshot }) => (newest === null || snapshot.taken_at > newest ? snapshot.taken_at : newest),
    null,
  );

  return {
    subnets: latest.length,
    snapshots: latest.length,
    takenAt,
    dryRun: !options.store,
    durationMs: now().getTime() - startedAt,
  };
}
