import { describe, expect, it } from "vitest";

import { TtlCache } from "./ttl-cache";

function setup(options: { ttlMs?: number; maxEntries?: number } = {}) {
  let clock = 0;
  const cache = new TtlCache<string>({ ttlMs: options.ttlMs ?? 1_000, maxEntries: options.maxEntries, now: () => clock });
  let loads = 0;
  const load = (value: string) => async () => {
    loads++;
    return value;
  };
  return {
    cache,
    load,
    loads: () => loads,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe("TtlCache", () => {
  it("loads once and serves the value until the TTL passes", async () => {
    const { cache, load, loads, advance } = setup();

    expect(await cache.getOrLoad("a", load("first"))).toBe("first");
    advance(999);
    expect(await cache.getOrLoad("a", load("second"))).toBe("first");
    expect(loads()).toBe(1);

    advance(1);
    expect(await cache.getOrLoad("a", load("second"))).toBe("second");
    expect(loads()).toBe(2);
  });

  it("keeps keys apart", async () => {
    const { cache, load } = setup();
    expect(await cache.getOrLoad("a", load("A"))).toBe("A");
    expect(await cache.getOrLoad("b", load("B"))).toBe("B");
  });

  it("shares one load between callers that ask at the same time", async () => {
    const { cache, load, loads } = setup();
    const values = await Promise.all([
      cache.getOrLoad("a", load("x")),
      cache.getOrLoad("a", load("y")),
      cache.getOrLoad("a", load("z")),
    ]);
    expect(values).toEqual(["x", "x", "x"]);
    expect(loads()).toBe(1);
  });

  it("does not cache a failed load", async () => {
    const { cache, load } = setup();
    await expect(
      cache.getOrLoad("a", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await cache.getOrLoad("a", load("recovered"))).toBe("recovered");
  });

  it("drops the oldest entries past the size limit", async () => {
    const { cache, load, loads } = setup({ maxEntries: 2 });
    await cache.getOrLoad("a", load("A"));
    await cache.getOrLoad("b", load("B"));
    await cache.getOrLoad("c", load("C"));
    expect(cache.size).toBe(2);

    await cache.getOrLoad("c", load("C2"));
    expect(loads()).toBe(3);
    await cache.getOrLoad("a", load("A2"));
    expect(loads()).toBe(4);
  });

  it("forgets everything on clear", async () => {
    const { cache, load, loads } = setup();
    await cache.getOrLoad("a", load("A"));
    cache.clear();
    await cache.getOrLoad("a", load("A"));
    expect(loads()).toBe(2);
  });
});
