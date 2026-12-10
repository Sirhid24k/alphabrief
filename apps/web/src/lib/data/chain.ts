/**
 * Client for the chain service (services/chain): read-only Bittensor reads
 * made with the bittensor SDK on Finney, used to cross-check Taostats.
 *
 * The chain service is a data source, not a subnet integration, so it does
 * not go through the subnet registry and does not count toward the bonus.
 *
 * Nothing here throws. Every call returns a result the caller can branch on,
 * so a brief still renders when the service is asleep, slow or down
 * (CLAUDE.md rule 4). On the free host the service sleeps after 15 idle
 * minutes and takes about a minute to wake; the first call after that comes
 * back "unavailable".
 */

import { z } from "zod";

import { TtlCache } from "./ttl-cache";

const fraction = z.number().min(0).max(1).nullable();

export const chainHealthSchema = z.object({
  ok: z.boolean(),
  network: z.string(),
  block: z.number().int().nullable(),
  reason: z.string().nullish(),
});

export const chainSubnetSchema = z.object({
  netuid: z.number().int().min(0),
  name: z.string().nullable(),
  /** Owner coldkey (SS58). Root has none. */
  owner: z.string().nullable(),
  /** Blocks per epoch. */
  tempo: z.number().int(),
  /** Registered neurons. */
  neurons: z.number().int(),
});

export const chainSubnetSummarySchema = z.object({
  netuid: z.number().int().min(0),
  name: z.string().nullable(),
  network: z.string(),
  /** Block the metagraph was read at. */
  block: z.number().int(),
  tempo: z.number().int(),
  owner: z.string().nullable(),
  owner_hotkey: z.string().nullable(),
  neurons: z.number().int(),
  /** Neurons with non-zero dividends, the same rule as Taostats `active_validators`. */
  validators: z.number().int(),
  validator_permits: z.number().int(),
  /** Neurons with non-zero incentive, the same rule as Taostats `active_miners`. */
  miners: z.number().int(),
  miner_coldkeys: z.number().int(),
  alpha_price_tao: z.number().nullable(),
  alpha_stake: z.number(),
  root_tao_stake: z.number(),
  /** `alpha_stake` valued in TAO at the spot price. */
  total_stake_tao: z.number().nullable(),
  /** Share of validator stake weight held by the 10 largest permit holders. */
  top10_validator_stake_share: fraction,
  /** Herfindahl index, 0 to 1. Null when there is nothing to measure. */
  hhi_stake: fraction,
  hhi_incentive: fraction,
  hhi_incentive_by_coldkey: fraction,
});

const errorBodySchema = z.object({ error: z.string(), reason: z.string() });

export type ChainHealth = z.infer<typeof chainHealthSchema>;
export type ChainSubnet = z.infer<typeof chainSubnetSchema>;
export type ChainSubnetSummary = z.infer<typeof chainSubnetSummarySchema>;

export type ChainResult<T> =
  | { status: "ok"; data: T }
  /** The service answered, and the subnet does not exist on chain. */
  | { status: "not_found"; reason: string }
  /** No usable answer: not configured, asleep, timed out, chain down, or a bad shape. */
  | { status: "unavailable"; reason: string };

export interface ChainClientOptions {
  /** Defaults to `CHAIN_SERVICE_URL`. */
  baseUrl?: string;
  /** Per request. Default 10 s. */
  timeoutMs?: number;
  /** Good answers are reused for this long. Default 5 minutes, as the service itself caches. */
  cacheTtlMs?: number;
  /** Replaceable in tests. */
  fetchImpl?: typeof fetch;
  now?: () => number;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;

function unavailable(reason: string): { status: "unavailable"; reason: string } {
  return { status: "unavailable", reason };
}

/** Carries a result that is not "ok" out of the cache loader, so the cache does not keep it. */
class NotCached extends Error {
  constructor(readonly result: { status: "not_found" | "unavailable"; reason: string }) {
    super(result.reason);
  }
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

export function createChainClient(options: ChainClientOptions = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;
  const cache = new TtlCache<unknown>({ ttlMs: options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS, now: options.now });

  function baseUrl(): string | undefined {
    return (options.baseUrl ?? process.env.CHAIN_SERVICE_URL)?.trim().replace(/\/+$/, "") || undefined;
  }

  async function request<S extends z.ZodType>(path: string, schema: S): Promise<ChainResult<z.infer<S>>> {
    const base = baseUrl();
    if (!base) return unavailable("The chain service is not configured (CHAIN_SERVICE_URL is not set).");

    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (error) {
      if (isTimeout(error)) {
        return unavailable(
          `The chain service did not answer within ${timeoutMs / 1000} s. It sleeps when idle and takes about a minute to wake.`,
        );
      }
      return unavailable(`The chain service could not be reached: ${error instanceof Error ? error.message : String(error)}`);
    }

    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const failure = errorBodySchema.safeParse(body);
      if (response.status === 404 && failure.success && failure.data.error === "subnet_not_found") {
        return { status: "not_found", reason: failure.data.reason };
      }
      return unavailable(
        failure.success
          ? `The chain could not be read: ${failure.data.reason}`
          : `The chain service answered HTTP ${response.status}.`,
      );
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return unavailable(
        `The chain service answered in an unexpected shape (${issue.path.join(".") || "body"}: ${issue.message}).`,
      );
    }
    return { status: "ok", data: parsed.data };
  }

  /** Runs `request` and reuses a good answer. Anything else is asked again next time. */
  async function cached<S extends z.ZodType>(path: string, schema: S): Promise<ChainResult<z.infer<S>>> {
    try {
      const data = await cache.getOrLoad(path, async () => {
        const result = await request(path, schema);
        if (result.status !== "ok") throw new NotCached(result);
        return result.data;
      });
      return { status: "ok", data: data as z.infer<S> };
    } catch (error) {
      if (error instanceof NotCached) return error.result;
      throw error;
    }
  }

  return {
    /** Is the service up and can it reach the chain. Not cached. */
    async health(): Promise<ChainResult<ChainHealth>> {
      const result = await request("/health", chainHealthSchema);
      if (result.status === "ok" && !result.data.ok) {
        return unavailable(`The chain could not be read: ${result.data.reason ?? "no reason given"}`);
      }
      return result;
    },

    /** Every subnet on chain: netuid, name, owner, tempo. */
    listSubnets(): Promise<ChainResult<ChainSubnet[]>> {
      return cached("/subnets", z.array(chainSubnetSchema));
    },

    /** Validators, miners, stake and concentration for one subnet, read from its metagraph. */
    getSubnetSummary(netuid: number): Promise<ChainResult<ChainSubnetSummary>> {
      if (!Number.isInteger(netuid) || netuid < 0 || netuid > 65_535) {
        return Promise.resolve({ status: "not_found", reason: `${netuid} is not a valid netuid.` });
      }
      return cached(`/subnets/${netuid}/summary`, chainSubnetSummarySchema);
    },
  };
}

export type ChainClient = ReturnType<typeof createChainClient>;

let shared: ChainClient | undefined;

/** The process-wide client, so its cache is shared. */
export function chain(): ChainClient {
  shared ??= createChainClient();
  return shared;
}

export const getChainHealth = () => chain().health();
export const listChainSubnets = () => chain().listSubnets();
export const getChainSubnetSummary = (netuid: number) => chain().getSubnetSummary(netuid);
