/**
 * Manual ingest: the same job the daily cron runs.
 *
 *   pnpm ingest             read Taostats, upsert subnets, write one snapshot per subnet
 *   pnpm ingest --dry-run   read and map only; nothing is written
 *
 * Needs TAOSTATS_API_KEY, and for a real run NEXT_PUBLIC_SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY, in apps/web/.env.local. Uses 4 Taostats requests.
 */

import { parseArgs } from "node:util";

import { runIngest } from "../apps/web/src/lib/data/ingest";
import { createSupabaseStore } from "../apps/web/src/lib/data/store";
import { taostats } from "../apps/web/src/lib/data/taostats";
import { createAdminClient } from "../apps/web/src/lib/supabase/admin";
import { fail, loadEnv } from "./lib/env";

async function main(): Promise<void> {
  loadEnv();
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
  const dryRun = values["dry-run"];

  const source = taostats();
  const result = await runIngest({
    source,
    store: dryRun ? undefined : createSupabaseStore(createAdminClient()),
  });

  console.log(dryRun ? "Dry run: nothing was written." : "Ingest complete.");
  console.log(`  subnets:   ${result.subnets}`);
  console.log(`  snapshots: ${result.snapshots}`);
  console.log(`  taken at:  ${result.takenAt}`);
  console.log(`  duration:  ${(result.durationMs / 1000).toFixed(1)} s`);

  if (dryRun) {
    // The lists are cached, so this second read costs no request.
    const sample = (await source.listSubnets()).find((entry) => entry.subnet.netuid === 64);
    if (sample) {
      // `raw` is left out of the printout: it is the full Taostats payload.
      const snapshot = { ...sample.snapshot, raw: undefined };
      console.log("\nSample (SN64):");
      console.log(JSON.stringify({ subnet: sample.subnet, snapshot }, null, 2));
    }
  }
}

main().catch(fail);
