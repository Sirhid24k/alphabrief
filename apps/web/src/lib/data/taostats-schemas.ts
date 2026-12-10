/**
 * zod schemas for the Taostats API v1 responses AlphaBrief reads.
 *
 * Verified against https://api.taostats.io/openapi.json and live responses on
 * 2026-12-10. See docs/integrations.md for endpoints, units and limits.
 *
 * Each schema names only the fields AlphaBrief maps or relies on, and is
 * "loose": fields it does not name pass through untouched, so the raw payload
 * is kept whole and a new Taostats field never breaks a parse.
 *
 * Units, as Taostats serves them:
 *   - TAO and alpha amounts are RAO integers in a string (1 TAO = 10^9 RAO).
 *   - `price` is TAO per alpha as a decimal string.
 *   - `market_cap` is RAO as a decimal string that can carry a fraction.
 */

import { z } from "zod";

/** A non-negative integer in a string, such as an amount in RAO. */
const raoString = z.string().regex(/^\d+$/, "expected an integer string (RAO)");

/** A plain decimal in a string. Exponent notation is rejected on purpose. */
const decimalString = z.string().regex(/^-?\d+(\.\d+)?$/, "expected a decimal string");

/** ISO 8601 with milliseconds and a Z, such as 2026-12-10T00:20:24.000Z. */
const isoTimestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
  message: "expected an ISO 8601 timestamp",
});

const netuid = z.number().int().min(0);

export const paginationSchema = z.looseObject({
  current_page: z.number().int(),
  per_page: z.number().int(),
  total_items: z.number().int(),
  total_pages: z.number().int(),
  next_page: z.number().int().nullable(),
  prev_page: z.number().int().nullable(),
});

/** Every collection endpoint answers `{ data: [...], pagination: {...} }`. */
export const envelopeSchema = z.looseObject({
  data: z.array(z.unknown()),
  pagination: paginationSchema,
});

/** GET /v1/subnets/pools and GET /v1/subnets/pools/history: one pool snapshot. */
export const poolSchema = z.looseObject({
  netuid,
  block_number: z.number().int(),
  timestamp: isoTimestamp,
  symbol: z.string(),
  price: decimalString,
  market_cap: decimalString,
  tao_in_pool: raoString,
});

/** GET /v1/subnets/metrics: operational metrics for one subnet. */
export const metricsSchema = z.looseObject({
  netuid,
  block_number: z.number().int(),
  timestamp: isoTimestamp,
  owner: z.string().nullable(),
  registration_timestamp: isoTimestamp.nullable(),
  /** Neurons with non-zero dividends. */
  active_validators: z.number().int(),
  /** Neurons with non-zero incentive. */
  active_miners: z.number().int(),
  /** TAO injected into the subnet's pool in this block (RAO). */
  emission: raoString.nullable(),
  /** TAO the chain used to buy the subnet's alpha in this block (RAO). */
  excess_tao: raoString.nullable(),
});

/** GET /v1/subnets/identities: what the subnet owner published on chain. */
export const identitySchema = z.looseObject({
  netuid,
  subnet_name: z.string(),
  github_repo: z.string().nullable(),
  subnet_url: z.string().nullable(),
  subnet_contact: z.string().nullable(),
  description: z.string().nullable(),
  additional: z.string().nullable(),
  twitter: z.string().nullable(),
});

/** GET /v1/subnets/pools/aggregate: rolling 24-hour market figures. */
export const poolAggregateSchema = z.looseObject({
  netuid,
  block_number: z.number().int(),
  timestamp: isoTimestamp,
  tao_buy_volume_24_hr: raoString,
  tao_sell_volume_24_hr: raoString,
});

/** GET /v1/subnets/history: one subnet's emission at one block. */
export const subnetHistorySchema = z.looseObject({
  netuid,
  block_number: z.number().int(),
  timestamp: isoTimestamp,
  emission: raoString,
  excess_tao: raoString,
});

/** GET /v1/tokenomics/emission: TAO emitted by the chain in one block. */
export const blockEmissionSchema = z.looseObject({
  block_number: z.number().int(),
  timestamp: isoTimestamp,
  emission: raoString,
});

export type TaostatsPool = z.infer<typeof poolSchema>;
export type TaostatsMetrics = z.infer<typeof metricsSchema>;
export type TaostatsIdentity = z.infer<typeof identitySchema>;
export type TaostatsPoolAggregate = z.infer<typeof poolAggregateSchema>;
export type TaostatsSubnetHistory = z.infer<typeof subnetHistorySchema>;
export type TaostatsBlockEmission = z.infer<typeof blockEmissionSchema>;
