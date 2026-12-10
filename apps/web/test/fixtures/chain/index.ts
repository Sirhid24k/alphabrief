/** Loads the recorded chain service responses in this folder. See README.md. */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type ChainFixtureName = "health" | "subnets" | "summary-sn64" | "summary-not-found";

/**
 * A fresh copy on every call, so a test may edit what it gets.
 * Typed as an object for convenience; `subnets` is in fact an array of them.
 */
export function chainFixture(name: ChainFixtureName): Record<string, unknown> {
  const path = fileURLToPath(new URL(`./${name}.json`, import.meta.url));
  return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
}
