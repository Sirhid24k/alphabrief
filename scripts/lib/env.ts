/**
 * Loads `apps/web/.env.local` for the command-line scripts, so they use the
 * same variables as the app. Variables already set in the shell win.
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function loadEnv(): void {
  // `pnpm ingest` runs with apps/web as the working directory; a direct
  // `tsx scripts/ingest.ts` runs from the repo root. Try both.
  const candidates = [resolve(process.cwd(), ".env.local"), resolve(process.cwd(), "apps/web/.env.local")];
  const file = candidates.find((path) => existsSync(path));
  if (file) process.loadEnvFile(file);
}

/** Prints the error and exits non-zero. Error messages here never contain a key. */
export function fail(error: unknown): never {
  console.error(`\nFailed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
