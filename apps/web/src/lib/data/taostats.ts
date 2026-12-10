/**
 * Taostats API v1 client: subnet metrics for the explorer, reports and alerts.
 *
 * Taostats is a data source, not a subnet integration, so it does not go
 * through the subnet registry and does not count toward the subnet bonus.
 *
 * Every request is zod-validated, cached for 10 minutes, retried with backoff
 * and held to the plan's per-minute limit. Endpoints, units and limits are
 * recorded in docs/integrations.md (verified 2026-12-10).
 */

import type { z } from "zod";

import { fetchJson, type FetchJsonOptions } from "./http";
import { SlidingWindowLimiter, type Sleep } from "./rate-limiter";
import { mapHistory, mapLatest, type SnapshotRow, type SubnetLatest } from "./taostats-mapping";
import {
  blockEmissionSchema,
  envelopeSchema,
  identitySchema,
  metricsSchema,
  poolAggregateSchema,
  poolSchema,
  subnetHistorySchema,
  type TaostatsPool,
  type TaostatsSubnetHistory,
} from "./taostats-schemas";
import { TtlCache } from "./ttl-cache";

export type { SnapshotRow, SubnetLatest, SubnetRow } from "./taostats-mapping";

const BASE_URL = "https://api.taostats.io";
const CACHE_TTL_MS = 10 * 60 * 1000;
/** The Free plan allows 5 API credits a minute. One request costs one credit. */
const DEFAULT_REQUESTS_PER_MINUTE = 5;
/** A minute plus a margin, because the server's window is not ours. */
const RATE_WINDOW_MS = 61_000;
/** Taostats serves at most 200 rows a page. */
const PAGE_SIZE = 200;
const MAX_PAGES = 50;
/** `/v1/subnets/pools/history` accepts up to 20 netuids in one call. */
export const POOL_HISTORY_MAX_NETUIDS = 20;
const SECONDS_PER_DAY = 86_400;

/** A response that did not match the shape the code expects. */
export class TaostatsSchemaError extends Error {
  readonly path: string;

  constructor(path: string, detail: string) {
    super(`Taostats ${path} returned an unexpected shape: ${detail}`);
    this.name = "TaostatsSchemaError";
    this.path = path;
  }
}

export interface TaostatsClientOptions {
  /** Defaults to `TAOSTATS_API_KEY`. */
  apiKey?: string;
  baseUrl?: string;
  /** Defaults to `TAOSTATS_RATE_LIMIT_PER_MIN`, else 5 (the Free plan). */
  requestsPerMinute?: number;
  cacheTtlMs?: number;
  maxRetries?: number;
  /** Replaceable in tests. */
  fetchImpl?: typeof fetch;
  sleep?: Sleep;
  now?: () => number;
}

type Params = Record<string, string | number>;

function summarize(error: z.ZodError): string {
  return error.issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

function requestsPerMinuteFromEnv(): number {
  const raw = Number(process.env.TAOSTATS_RATE_LIMIT_PER_MIN);
  return Number.isFinite(raw) && raw >= 1 ? raw : DEFAULT_REQUESTS_PER_MINUTE;
}

export function createTaostatsClient(options: TaostatsClientOptions = {}) {
  const baseUrl = options.baseUrl ?? BASE_URL;
  const now = options.now ?? Date.now;
  const cache = new TtlCache<unknown>({ ttlMs: options.cacheTtlMs ?? CACHE_TTL_MS, now });
  const limiter = new SlidingWindowLimiter({
    limit: options.requestsPerMinute ?? requestsPerMinuteFromEnv(),
    windowMs: RATE_WINDOW_MS,
    now,
    sleep: options.sleep,
  });

  function apiKey(): string {
    const key = options.apiKey ?? process.env.TAOSTATS_API_KEY;
    if (!key) throw new Error("TAOSTATS_API_KEY is not set");
    return key;
  }

  /** One GET. Cached by URL; only a request that reaches the network uses a rate-limit slot. */
  function get(path: string, params: Params): Promise<unknown> {
    const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
    const url = `${baseUrl}${path}?${query}`;
    const fetchOptions: FetchJsonOptions = {
      // Taostats takes the key whole, with no "Bearer" prefix.
      headers: { Authorization: apiKey() },
      maxRetries: options.maxRetries,
      fetchImpl: options.fetchImpl,
      sleep: options.sleep,
    };
    return cache.getOrLoad(url, async () => {
      await limiter.acquire();
      return fetchJson(url, fetchOptions);
    });
  }

  /** Reads every page of a collection endpoint and validates each row. */
  async function getAll<S extends z.ZodType>(path: string, params: Params, rowSchema: S): Promise<z.infer<S>[]> {
    const rows: z.infer<S>[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const envelope = envelopeSchema.safeParse(await get(path, { ...params, limit: PAGE_SIZE, page }));
      if (!envelope.success) throw new TaostatsSchemaError(path, summarize(envelope.error));

      for (const [index, row] of envelope.data.data.entries()) {
        const parsed = rowSchema.safeParse(row);
        if (!parsed.success) {
          throw new TaostatsSchemaError(path, `row ${index} on page ${page}: ${summarize(parsed.error)}`);
        }
        rows.push(parsed.data);
      }
      if (envelope.data.pagination.next_page === null) return rows;
    }
    throw new TaostatsSchemaError(path, `more than ${MAX_PAGES} pages`);
  }

  /**
   * Start of the history window in Unix seconds, on a UTC midnight. Aligning
   * it keeps the URL, and so the cache key, the same for the whole day.
   */
  function windowStart(days: number): number {
    const today = Math.floor(now() / 1000 / SECONDS_PER_DAY) * SECONDS_PER_DAY;
    return today - Math.max(1, Math.floor(days)) * SECONDS_PER_DAY;
  }

  /** Daily pool snapshots for up to 20 subnets in one request per page. */
  function getPoolHistory(netuids: readonly number[], days: number): Promise<TaostatsPool[]> {
    if (netuids.length === 0) return Promise.resolve([]);
    if (netuids.length > POOL_HISTORY_MAX_NETUIDS) {
      throw new Error(`Taostats pool history takes at most ${POOL_HISTORY_MAX_NETUIDS} netuids per call`);
    }
    return getAll(
      "/v1/subnets/pools/history",
      { netuid: netuids.join(","), frequency: "by_day", timestamp_start: windowStart(days), order_dir: "asc" },
      poolSchema,
    );
  }

  /** Daily emission rows for one subnet. Taostats takes one netuid per call here. */
  function getEmissionHistory(netuid: number, days: number): Promise<TaostatsSubnetHistory[]> {
    return getAll(
      "/v1/subnets/history",
      { netuid, frequency: "by_day", timestamp_start: windowStart(days), order_dir: "asc" },
      subnetHistorySchema,
    );
  }

  /**
   * TAO the chain emitted per block over the last `days`, in RAO. Emission only
   * changes at a halving, so it is read at both ends of the window. Returns
   * null when the two differ: a halving fell inside the window and no single
   * figure applies.
   */
  async function getBlockEmission(days: number): Promise<bigint | null> {
    const path = "/v1/tokenomics/emission";
    const read = async (params: Params): Promise<bigint | null> => {
      const envelope = envelopeSchema.safeParse(await get(path, { ...params, limit: 1 }));
      if (!envelope.success) throw new TaostatsSchemaError(path, summarize(envelope.error));
      const [first] = envelope.data.data;
      if (first === undefined) return null;
      const row = blockEmissionSchema.safeParse(first);
      if (!row.success) throw new TaostatsSchemaError(path, summarize(row.error));
      return BigInt(row.data.emission);
    };

    const [oldest, newest] = await Promise.all([
      read({ timestamp_start: windowStart(days), order_dir: "asc" }),
      read({ order_dir: "desc" }),
    ]);
    return oldest !== null && oldest === newest ? oldest : null;
  }

  /**
   * Every live subnet with its identity and its latest snapshot.
   * Four requests (pools, metrics, identities, 24-hour aggregates), each one
   * page while there are 200 subnets or fewer.
   */
  async function listSubnets(): Promise<SubnetLatest[]> {
    const [pools, metrics, identities, aggregates] = await Promise.all([
      getAll("/v1/subnets/pools", {}, poolSchema),
      getAll("/v1/subnets/metrics", {}, metricsSchema),
      getAll("/v1/subnets/identities", {}, identitySchema),
      getAll("/v1/subnets/pools/aggregate", { order_by: "netuid", order_dir: "asc" }, poolAggregateSchema),
    ]);
    return mapLatest({ pools, metrics, identities, aggregates });
  }

  /**
   * One subnet's identity and latest snapshot, or null if the netuid is not live.
   * Reads the same four lists as `listSubnets`: a subnet's emission share needs
   * every subnet's emission, and the lists are cached, so this is usually free.
   */
  async function getSubnetLatest(netuid: number): Promise<SubnetLatest | null> {
    const all = await listSubnets();
    return all.find((entry) => entry.subnet.netuid === netuid) ?? null;
  }

  /** Daily snapshots for one subnet over the last `days`, oldest first. */
  async function getSubnetHistory(netuid: number, days: number): Promise<SnapshotRow[]> {
    const [pools, emissions, blockEmission] = await Promise.all([
      getPoolHistory([netuid], days),
      getEmissionHistory(netuid, days),
      getBlockEmission(days),
    ]);
    return mapHistory(pools, emissions, blockEmission);
  }

  return {
    listSubnets,
    getSubnetLatest,
    getSubnetHistory,
    getPoolHistory,
    getEmissionHistory,
    getBlockEmission,
  };
}

export type TaostatsClient = ReturnType<typeof createTaostatsClient>;

let shared: TaostatsClient | undefined;

/** The process-wide client. One instance, so its cache and rate limit are shared. */
export function taostats(): TaostatsClient {
  shared ??= createTaostatsClient();
  return shared;
}

export const listSubnets = () => taostats().listSubnets();
export const getSubnetLatest = (netuid: number) => taostats().getSubnetLatest(netuid);
export const getSubnetHistory = (netuid: number, days: number) => taostats().getSubnetHistory(netuid, days);
