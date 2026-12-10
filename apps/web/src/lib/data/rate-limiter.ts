/**
 * Client-side rate limiter: at most `limit` calls in any window of `windowMs`.
 *
 * It lets a short job run its few calls at once and makes a long job (the
 * backfill) queue, instead of spacing every call evenly. Callers are served
 * in the order they asked.
 */

export type Sleep = (ms: number) => Promise<void>;

export const sleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export interface SlidingWindowLimiterOptions {
  limit: number;
  windowMs: number;
  /** Clock and timer, replaceable in tests. */
  now?: () => number;
  sleep?: Sleep;
}

export class SlidingWindowLimiter {
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly sleep: Sleep;
  /** Start times of the calls made inside the current window, oldest first. */
  private stamps: number[] = [];
  private queue: Promise<void> = Promise.resolve();

  constructor(options: SlidingWindowLimiterOptions) {
    if (!Number.isFinite(options.limit) || options.limit < 1) {
      throw new Error(`Rate limit must be at least 1, got ${options.limit}`);
    }
    this.limit = Math.floor(options.limit);
    this.windowMs = options.windowMs;
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? sleep;
  }

  /** Resolves when the caller may make its call. */
  acquire(): Promise<void> {
    const turn = this.queue.then(() => this.take());
    this.queue = turn.catch(() => undefined);
    return turn;
  }

  private async take(): Promise<void> {
    for (;;) {
      const now = this.now();
      this.stamps = this.stamps.filter((stamp) => now - stamp < this.windowMs);
      if (this.stamps.length < this.limit) {
        this.stamps.push(now);
        return;
      }
      await this.sleep(this.stamps[0] + this.windowMs - now);
    }
  }
}
