/** An in-memory `SubnetStore` for tests. It records every write, in order. */

import type { StoredSubnet, SubnetStore } from "../src/lib/data/store";
import type { SnapshotRow } from "../src/lib/data/taostats-mapping";

export function createFakeStore(initial: StoredSubnet[] = []) {
  const subnets = new Map(initial.map((row) => [row.netuid, row]));
  const snapshots = new Map<string, SnapshotRow>();
  const writes: string[] = [];

  const store: SubnetStore = {
    async readSubnets() {
      return [...subnets.values()];
    },
    async upsertSubnets(rows) {
      writes.push(`subnets:${rows.length}`);
      for (const row of rows) subnets.set(row.netuid, row);
    },
    async upsertSnapshots(rows) {
      writes.push(`snapshots:${rows.length}`);
      for (const row of rows) snapshots.set(`${row.netuid}@${row.taken_at}`, row);
    },
  };

  return { store, subnets, snapshots, writes };
}
