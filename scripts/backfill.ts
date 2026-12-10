/**
 * Backfill daily history per subnet, so charts are not empty.
 *
 *   pnpm backfill                      30 days for every live subnet
 *   pnpm backfill --days 14            a shorter window
 *   pnpm backfill --top 20             only the 20 largest subnets by market cap
 *   pnpm backfill --netuids 64,13,22   only these subnets
 *   pnpm backfill --skip-emission      prices only: about 5 minutes instead of 35
 *   pnpm backfill --dry-run            read and map only; nothing is written
 *
 * Rate-limit aware: requests are held to TAOSTATS_RATE_LIMIT_PER_MIN (default
 * 5, the Free plan). Every live subnet over 30 days is about 170 requests.
 * Safe to stop and run again: rows are upserted, never duplicated.
 */

import { parseArgs } from "node:util";

import { runBackfill } from "../apps/web/src/lib/data/backfill";
import { createSupabaseStore } from "../apps/web/src/lib/data/store";
import { taostats } from "../apps/web/src/lib/data/taostats";
import { createAdminClient } from "../apps/web/src/lib/supabase/admin";
import { fail, loadEnv } from "./lib/env";

function positiveInt(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error(`--${name} must be a whole number above 0`);
  return parsed;
}

function netuidList(value: string | undefined): number[] | undefined {
  if (value === undefined) return undefined;
  const netuids = value.split(",").map((part) => Number(part.trim()));
  if (netuids.some((netuid) => !Number.isInteger(netuid) || netuid < 0)) {
    throw new Error("--netuids must be a comma-separated list of subnet numbers, such as 64,13,22");
  }
  return netuids;
}

async function main(): Promise<void> {
  loadEnv();
  const { values } = parseArgs({
    options: {
      days: { type: "string" },
      top: { type: "string" },
      netuids: { type: "string" },
      "skip-emission": { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const dryRun = values["dry-run"];
  const startedAt = Date.now();

  const result = await runBackfill({
    source: taostats(),
    store: dryRun ? undefined : createSupabaseStore(createAdminClient()),
    days: positiveInt("days", values.days),
    top: positiveInt("top", values.top),
    netuids: netuidList(values.netuids),
    skipEmission: values["skip-emission"],
    log: (message) => {
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      console.log(`[${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}] ${message}`);
    },
  });

  console.log(dryRun ? "\nDry run: nothing was written." : "\nBackfill complete.");
  console.log(`  subnets:        ${result.subnets}`);
  console.log(`  snapshots:      ${result.snapshots}`);
  console.log(`  days per subnet: ${result.minDays} to ${result.maxDays}`);
  console.log(`  with emission:  ${result.withEmission} subnets`);
  if (result.emissionCheck) {
    const { min, max } = result.emissionCheck;
    console.log(`  emission check: subnet emission adds up to ${min.toFixed(6)} to ${max.toFixed(6)} of the block emission`);
  }
  console.log(`  duration:       ${(result.durationMs / 60000).toFixed(1)} min`);
}

main().catch(fail);
