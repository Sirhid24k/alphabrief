import { describe, expect, it } from "vitest";

import { SlidingWindowLimiter } from "./rate-limiter";

/** A limiter on a fake clock. Sleeping moves the clock, so tests take no real time. */
function setup(limit: number, windowMs = 60_000) {
  let clock = 0;
  const sleeps: number[] = [];
  const limiter = new SlidingWindowLimiter({
    limit,
    windowMs,
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
  });
  return {
    limiter,
    sleeps,
    now: () => clock,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe("SlidingWindowLimiter", () => {
  it("lets a burst up to the limit through at once", async () => {
    const { limiter, sleeps } = setup(5);
    for (let i = 0; i < 5; i++) await limiter.acquire();
    expect(sleeps).toEqual([]);
  });

  it("holds the next call until the oldest one leaves the window", async () => {
    const { limiter, sleeps, advance, now } = setup(2);
    await limiter.acquire(); // t = 0
    advance(20_000);
    await limiter.acquire(); // t = 20 s
    advance(10_000);
    await limiter.acquire(); // waits until t = 60 s

    expect(sleeps).toEqual([30_000]);
    expect(now()).toBe(60_000);
  });

  it("never allows more than the limit inside any window", async () => {
    const { limiter, now } = setup(5);
    const startedAt: number[] = [];
    for (let i = 0; i < 23; i++) {
      await limiter.acquire();
      startedAt.push(now());
    }
    for (let i = 5; i < startedAt.length; i++) {
      expect(startedAt[i] - startedAt[i - 5]).toBeGreaterThanOrEqual(60_000);
    }
    // 23 calls at 5 a minute: four full waits.
    expect(now()).toBe(240_000);
  });

  it("serves callers in the order they asked", async () => {
    const { limiter } = setup(1);
    const order: number[] = [];
    await Promise.all([1, 2, 3, 4].map((id) => limiter.acquire().then(() => order.push(id))));
    expect(order).toEqual([1, 2, 3, 4]);
  });

  it("rejects a limit below 1", () => {
    expect(() => setup(0)).toThrow(/at least 1/);
    expect(() => setup(Number.NaN)).toThrow(/at least 1/);
  });
});
