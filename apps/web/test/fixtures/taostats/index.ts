/** Loads the recorded Taostats responses in this folder. See README.md. */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type FixtureName =
  | "pools"
  | "metrics"
  | "identities"
  | "pools-aggregate"
  | "pools-history"
  | "subnets-history"
  | "tokenomics-emission";

export interface Fixture {
  data: Record<string, unknown>[];
  pagination: Record<string, unknown>;
}

/** A fresh copy on every call, so a test may edit what it gets. */
export function fixture(name: FixtureName): Fixture {
  const path = fileURLToPath(new URL(`./${name}.json`, import.meta.url));
  return JSON.parse(readFileSync(path, "utf8")) as Fixture;
}

/** The fixture that answers a Taostats path, as the fake fetch in tests needs it. */
export const FIXTURE_BY_PATH: Record<string, FixtureName> = {
  "/v1/subnets/pools": "pools",
  "/v1/subnets/metrics": "metrics",
  "/v1/subnets/identities": "identities",
  "/v1/subnets/pools/aggregate": "pools-aggregate",
  "/v1/subnets/pools/history": "pools-history",
  "/v1/subnets/history": "subnets-history",
  "/v1/tokenomics/emission": "tokenomics-emission",
};
