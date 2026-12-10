import { describe, expect, it } from "vitest";

import { fixture, FIXTURE_BY_PATH, type Fixture } from "../../../test/fixtures/taostats";
import { HttpError } from "./http";
import { createTaostatsClient, TaostatsSchemaError } from "./taostats";

const API_KEY = "tao-test-key:signature";
const START = Date.parse("2026-12-10T00:30:00.000Z");

type Reply = { status?: number; body: unknown; headers?: Record<string, string> };
type Handler = (url: URL, call: number) => Reply | undefined;

/**
 * A client wired to recorded responses, a fake clock and a fake timer.
 * `override` can answer a request itself; returning undefined falls back to
 * the fixture for that path.
 */
function harness(override?: Handler, options: { requestsPerMinute?: number; maxRetries?: number } = {}) {
  let clock = START;
  const requests: { url: URL; authorization: string | null }[] = [];
  const sleeps: number[] = [];

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    requests.push({ url, authorization: new Headers(init?.headers).get("authorization") });
    const reply = override?.(url, requests.length) ?? { body: fixture(FIXTURE_BY_PATH[url.pathname]) };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200, headers: reply.headers });
  };

  const client = createTaostatsClient({
    apiKey: API_KEY,
    fetchImpl,
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
    requestsPerMinute: options.requestsPerMinute ?? 1000,
    maxRetries: options.maxRetries,
  });

  return {
    client,
    requests,
    sleeps,
    paths: () => requests.map((request) => request.url.pathname),
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

const error = (status: number, message: string): Reply => ({ status, body: { status_code: status, message } });

describe("listSubnets", () => {
  it("reads the four latest lists and maps every subnet", async () => {
    const { client, requests, paths } = harness();
    const latest = await client.listSubnets();

    expect(latest).toHaveLength(137);
    expect(latest[64].subnet.name).toBe("Chutes");
    expect(latest[64].snapshot.emission_share).toBe("0.068805199008");
    expect(paths().sort()).toEqual([
      "/v1/subnets/identities",
      "/v1/subnets/metrics",
      "/v1/subnets/pools",
      "/v1/subnets/pools/aggregate",
    ]);
    expect(requests.every((request) => request.url.origin === "https://api.taostats.io")).toBe(true);
    expect(requests.every((request) => request.url.searchParams.get("limit") === "200")).toBe(true);
  });

  it("sends the API key whole, with no Bearer prefix", async () => {
    const { client, requests } = harness();
    await client.listSubnets();
    expect(requests.map((request) => request.authorization)).toEqual(Array(4).fill(API_KEY));
  });

  it("serves a second call from the cache for 10 minutes, then asks again", async () => {
    const { client, requests, advance } = harness();
    await client.listSubnets();
    await client.listSubnets();
    expect(requests).toHaveLength(4);

    advance(9 * 60 * 1000);
    await client.listSubnets();
    expect(requests).toHaveLength(4);

    advance(61 * 1000);
    await client.listSubnets();
    expect(requests).toHaveLength(8);
  });

  it("follows pagination until next_page is null", async () => {
    const pools = fixture("pools");
    const page = (rows: Fixture["data"], next: number | null): Reply => ({
      body: { data: rows, pagination: { ...pools.pagination, next_page: next } },
    });
    const { client, requests } = harness((url) => {
      if (url.pathname !== "/v1/subnets/pools") return undefined;
      return url.searchParams.get("page") === "1" ? page(pools.data.slice(0, 100), 2) : page(pools.data.slice(100), null);
    });

    const latest = await client.listSubnets();
    const poolPages = requests
      .filter((request) => request.url.pathname === "/v1/subnets/pools")
      .map((request) => request.url.searchParams.get("page"));

    expect(poolPages).toEqual(["1", "2"]);
    expect(latest).toHaveLength(137);
    expect(latest[136].snapshot.alpha_price_tao).not.toBeNull();
  });
});

describe("getSubnetLatest", () => {
  it("returns one subnet and shares the cached lists", async () => {
    const { client, requests } = harness();
    const sn13 = await client.getSubnetLatest(13);
    const sn64 = await client.getSubnetLatest(64);

    expect(sn13?.subnet.netuid).toBe(13);
    expect(sn64?.subnet.name).toBe("Chutes");
    expect(requests).toHaveLength(4);
  });

  it("returns null for a netuid that is not live", async () => {
    const { client } = harness();
    expect(await client.getSubnetLatest(9999)).toBeNull();
  });
});

describe("getSubnetHistory", () => {
  // The recorded history holds SN13 and SN64; a real call for one netuid returns only that one.
  const onlyNetuid: Handler = (url) => {
    if (url.pathname !== "/v1/subnets/pools/history") return undefined;
    const pools = fixture("pools-history");
    const netuid = Number(url.searchParams.get("netuid"));
    return { body: { ...pools, data: pools.data.filter((row) => row.netuid === netuid) } };
  };

  it("returns daily snapshots with the emission share, oldest first", async () => {
    const { client } = harness(onlyNetuid);
    const rows = await client.getSubnetHistory(64, 4);

    expect(rows.map((row) => row.taken_at.slice(0, 10))).toEqual([
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
    ]);
    expect(rows[0].emission_share).toBe("0.070945192");
    expect(rows[3].alpha_price_tao).toBe("0.057340393");
  });

  it("asks for daily points from a UTC midnight, so the URL is stable all day", async () => {
    const { client, requests } = harness(onlyNetuid);
    await client.getSubnetHistory(64, 4);

    const pools = requests.find((request) => request.url.pathname === "/v1/subnets/pools/history")!;
    expect(pools.url.searchParams.get("netuid")).toBe("64");
    expect(pools.url.searchParams.get("frequency")).toBe("by_day");
    expect(pools.url.searchParams.get("order_dir")).toBe("asc");
    // 2026-12-10T00:00:00Z minus 4 days.
    expect(pools.url.searchParams.get("timestamp_start")).toBe(String(Date.parse("2026-12-06T00:00:00Z") / 1000));

    const history = requests.find((request) => request.url.pathname === "/v1/subnets/history")!;
    expect(history.url.searchParams.get("netuid")).toBe("64");
  });

  it("leaves the emission share empty when the block emission changed in the window", async () => {
    const { client } = harness((url) => {
      if (url.pathname === "/v1/tokenomics/emission" && url.searchParams.get("order_dir") === "asc") {
        const emission = fixture("tokenomics-emission");
        return { body: { ...emission, data: [{ ...emission.data[0], emission: "1000000000" }] } };
      }
      return onlyNetuid(url, 0);
    });
    const rows = await client.getSubnetHistory(64, 4);

    expect(rows).toHaveLength(4);
    expect(rows.every((row) => row.emission_share === null)).toBe(true);
  });
});

describe("getPoolHistory", () => {
  it("sends up to 20 netuids in one request", async () => {
    const { client, requests } = harness();
    const rows = await client.getPoolHistory([64, 13], 4);

    expect(rows).toHaveLength(8);
    expect(requests).toHaveLength(1);
    expect(requests[0].url.searchParams.get("netuid")).toBe("64,13");
  });

  it("refuses more than 20 netuids and makes no request for none", async () => {
    const { client, requests } = harness();
    const tooMany = Array.from({ length: 21 }, (_, netuid) => netuid);

    expect(() => client.getPoolHistory(tooMany, 4)).toThrow(/at most 20/);
    expect(await client.getPoolHistory([], 4)).toEqual([]);
    expect(requests).toHaveLength(0);
  });
});

describe("failures", () => {
  it("waits and retries after a 429, then succeeds", async () => {
    const { client, sleeps, requests } = harness((_url, call) => (call === 1 ? error(429, "Too Many Requests") : undefined));
    const rows = await client.getPoolHistory([64, 13], 4);

    expect(rows).toHaveLength(8);
    expect(requests).toHaveLength(2);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toBeGreaterThanOrEqual(15_000);
  });

  it("waits as long as Retry-After says", async () => {
    const { client, sleeps } = harness((_url, call) =>
      call === 1 ? { ...error(429, "Too Many Requests"), headers: { "retry-after": "7" } } : undefined,
    );
    await client.getPoolHistory([64], 4);

    expect(sleeps[0]).toBeGreaterThanOrEqual(7_000);
    expect(sleeps[0]).toBeLessThan(7_300);
  });

  it("backs off 1 s, 2 s, 4 s on server errors, then gives up", async () => {
    const { client, sleeps, requests } = harness(() => error(503, "upstream down"));
    const failure = await client.getPoolHistory([64], 4).catch((caught: unknown) => caught);

    expect(failure).toBeInstanceOf(HttpError);
    expect((failure as HttpError).status).toBe(503);
    expect((failure as HttpError).message).toContain("upstream down");
    expect(requests).toHaveLength(4);
    expect(sleeps.map((ms) => Math.floor(ms / 1000))).toEqual([1, 2, 4]);
  });

  it("does not retry a rejected key, and keeps the key out of the error", async () => {
    const { client, requests } = harness(() => error(401, "Invalid API key"));
    const failure = await client.listSubnets().catch((caught: unknown) => caught);

    expect(failure).toBeInstanceOf(HttpError);
    expect((failure as HttpError).status).toBe(401);
    expect((failure as HttpError).message).not.toContain(API_KEY);
    expect(requests).toHaveLength(4);
  });

  it("does not cache a failure", async () => {
    let fail = true;
    const { client, requests } = harness(() => (fail ? error(400, "bad request") : undefined));

    await expect(client.getPoolHistory([64], 4)).rejects.toBeInstanceOf(HttpError);
    fail = false;
    await expect(client.getPoolHistory([64], 4)).resolves.toHaveLength(8);
    expect(requests).toHaveLength(2);
  });

  it("names the endpoint and the field when a row has the wrong shape", async () => {
    const { client } = harness((url) => {
      if (url.pathname !== "/v1/subnets/pools") return undefined;
      const pools = fixture("pools");
      pools.data[3].price = 0.05;
      return { body: pools };
    });
    const failure = await client.listSubnets().catch((caught: unknown) => caught);

    expect(failure).toBeInstanceOf(TaostatsSchemaError);
    expect((failure as TaostatsSchemaError).path).toBe("/v1/subnets/pools");
    expect((failure as TaostatsSchemaError).message).toMatch(/row 3 on page 1: price/);
  });

  it("reports a body that is not a collection", async () => {
    const { client } = harness(() => ({ body: { unexpected: true } }));
    await expect(client.listSubnets()).rejects.toBeInstanceOf(TaostatsSchemaError);
  });

  it("says so when the API key is missing", async () => {
    const previous = process.env.TAOSTATS_API_KEY;
    delete process.env.TAOSTATS_API_KEY;
    try {
      const client = createTaostatsClient({ fetchImpl: async () => new Response("{}") });
      await expect(client.getPoolHistory([64], 4)).rejects.toThrow("TAOSTATS_API_KEY is not set");
    } finally {
      if (previous !== undefined) process.env.TAOSTATS_API_KEY = previous;
    }
  });
});

describe("rate limit", () => {
  it("holds the sixth request until a minute has passed on the Free plan", async () => {
    const { client, sleeps, requests } = harness(undefined, { requestsPerMinute: 5 });

    for (let netuid = 1; netuid <= 5; netuid++) await client.getEmissionHistory(netuid, 4);
    expect(sleeps).toEqual([]);

    await client.getEmissionHistory(6, 4);
    expect(requests).toHaveLength(6);
    expect(sleeps).toEqual([61_000]);
  });

  it("does not spend a slot on a cached answer", async () => {
    const { client, sleeps, requests } = harness(undefined, { requestsPerMinute: 2 });

    for (let i = 0; i < 6; i++) await client.getEmissionHistory(64, 4);
    expect(requests).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });
});
