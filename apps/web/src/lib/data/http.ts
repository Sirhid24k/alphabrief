/**
 * JSON GET with a timeout, retries and exponential backoff (CLAUDE.md rule 6).
 *
 * Retries: network errors, timeouts, and HTTP 408, 429, 500, 502, 503, 504.
 * A `Retry-After` header wins over the computed delay. Other statuses fail at
 * once, because repeating a bad request does not fix it.
 *
 * Error messages never contain request headers, so an API key cannot leak
 * into a log through this module.
 */

import { sleep as realSleep, type Sleep } from "./rate-limiter";

export class HttpError extends Error {
  readonly status: number;
  readonly url: string;
  readonly attempts: number;

  constructor(message: string, details: { status: number; url: string; attempts: number }) {
    super(message);
    this.name = "HttpError";
    this.status = details.status;
    this.url = details.url;
    this.attempts = details.attempts;
  }
}

export interface FetchJsonOptions {
  headers?: Record<string, string>;
  /** Retries after the first attempt. Default 3. */
  maxRetries?: number;
  /** First delay after a network error or a 5xx. Doubles each retry. Default 1 s. */
  baseDelayMs?: number;
  /** First delay after a 429 with no `Retry-After`. Doubles each retry. Default 15 s. */
  rateLimitDelayMs?: number;
  /** No single wait is longer than this. Default 60 s. */
  maxDelayMs?: number;
  /** Per attempt. Default 30 s. */
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: Sleep;
  /** Returns a number in [0, 1). Spreads retries so clients do not align. */
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/** Reads `Retry-After` as milliseconds. It is either seconds or an HTTP date. */
export function parseRetryAfter(value: string | null, nowMs: number): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - nowMs);
}

/** Pulls a short, safe message out of an error body such as `{ "message": "…" }`. */
function describeBody(body: string): string {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && "message" in parsed) {
      const message = (parsed as { message: unknown }).message;
      if (typeof message === "string") return message.slice(0, 300);
    }
  } catch {
    // Not JSON: fall through to the raw text.
  }
  return body.replace(/\s+/g, " ").trim().slice(0, 300);
}

export async function fetchJson(url: string, options: FetchJsonOptions = {}): Promise<unknown> {
  const {
    headers,
    maxRetries = 3,
    baseDelayMs = 1_000,
    rateLimitDelayMs = 15_000,
    maxDelayMs = 60_000,
    timeoutMs = 30_000,
    fetchImpl = fetch,
    sleep = realSleep,
    random = Math.random,
  } = options;

  for (let attempt = 0; ; attempt++) {
    const attempts = attempt + 1;
    const canRetry = attempt < maxRetries;
    let waitMs: number;

    try {
      const response = await fetchImpl(url, {
        headers: { Accept: "application/json", ...headers },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });

      if (response.ok) return (await response.json()) as unknown;

      const detail = describeBody(await response.text().catch(() => ""));
      const error = new HttpError(
        `HTTP ${response.status} from ${url}${detail ? `: ${detail}` : ""}`,
        { status: response.status, url, attempts },
      );
      if (!canRetry || !RETRYABLE_STATUS.has(response.status)) throw error;

      const first = response.status === 429 ? rateLimitDelayMs : baseDelayMs;
      waitMs = parseRetryAfter(response.headers.get("retry-after"), Date.now()) ?? first * 2 ** attempt;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      // fetch rejects on network failure and on the timeout above.
      if (!canRetry) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new HttpError(`Request to ${url} failed after ${attempts} attempts: ${reason}`, {
          status: 0,
          url,
          attempts,
        });
      }
      waitMs = baseDelayMs * 2 ** attempt;
    }

    await sleep(Math.min(maxDelayMs, waitMs) + Math.floor(random() * 250));
  }
}
