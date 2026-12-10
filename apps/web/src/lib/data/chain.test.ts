import { describe, expect, it } from "vitest";

import { chainFixture } from "../../../test/fixtures/chain";
import { chainSubnetSummarySchema, createChainClient } from "./chain";

const BASE = "https://chain.alphabrief.test";

type Reply = { status?: number; body?: unknown; text?: string } | Error;

/** A chain client wired to scripted replies. `route` returns the reply for a path. */
function harness(route: (path: string, call: number) => Reply, options: { baseUrl?: string; timeoutMs?: number } = {}) {
  const requests: string[] = [];
  let clock = 0;

  const fetchImpl: typeof fetch = async (input) => {
    const url = new URL(String(input));
    requests.push(url.pathname);
    const reply = route(url.pathname, requests.length);
    if (reply instanceof Error) throw reply;
    return new Response(reply.text ?? JSON.stringify(reply.body), { status: reply.status ?? 200 });
  };

  const client = createChainClient({
    baseUrl: "baseUrl" in options ? options.baseUrl : BASE,
    timeoutMs: options.timeoutMs,
    fetchImpl,
    now: () => clock,
  });

  return {
    client,
    requests,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

const recorded = (path: string): Reply => {
  if (path === "/health") return { body: chainFixture("health") };
  if (path === "/subnets") return { body: chainFixture("subnets") };
  if (path === "/subnets/64/summary") return { body: chainFixture("summary-sn64") };
  return { status: 404, body: chainFixture("summary-not-found") };
};

function named(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe("getSubnetSummary", () => {
  it("returns the recorded summary of SN64", async () => {
    const { client, requests } = harness(recorded);
    const result = await client.getSubnetSummary(64);

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.data).toMatchObject({
      netuid: 64,
      name: "Chutes",
      network: "finney",
      block: 9688668,
      owner: "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9",
      validators: 14,
      miners: 15,
      neurons: 256,
    });
    expect(result.data.top10_validator_stake_share).toBeCloseTo(0.98858, 5);
    expect(result.data.hhi_stake).toBeCloseTo(0.22199, 5);
    expect(requests).toEqual(["/subnets/64/summary"]);
  });

  it("reuses a good answer for five minutes, then asks again", async () => {
    const { client, requests, advance } = harness(recorded);
    await client.getSubnetSummary(64);
    advance(4 * 60 * 1000);
    await client.getSubnetSummary(64);
    expect(requests).toHaveLength(1);

    advance(61 * 1000);
    await client.getSubnetSummary(64);
    expect(requests).toHaveLength(2);
  });

  it("says not_found for a subnet the chain does not have", async () => {
    const { client } = harness(recorded);
    expect(await client.getSubnetSummary(9999)).toEqual({
      status: "not_found",
      reason: "There is no subnet with netuid 9999 on finney.",
    });
  });

  it("does not call the service for a netuid that cannot exist", async () => {
    const { client, requests } = harness(recorded);
    for (const netuid of [-1, 1.5, 65_536, Number.NaN]) {
      expect((await client.getSubnetSummary(netuid)).status).toBe("not_found");
    }
    expect(requests).toEqual([]);
  });

  it("passes on the service's reason when the chain is down", async () => {
    const { client } = harness(() => ({
      status: 503,
      body: { error: "chain_unavailable", reason: "metagraph(64) timed out after 20 s on finney", network: "finney" },
    }));
    expect(await client.getSubnetSummary(64)).toEqual({
      status: "unavailable",
      reason: "The chain could not be read: metagraph(64) timed out after 20 s on finney",
    });
  });

  it("does not cache a failure, so recovery is seen at once", async () => {
    const { client, requests } = harness((path, call) =>
      call === 1 ? { status: 503, body: { error: "chain_unavailable", reason: "rpc down" } } : recorded(path),
    );
    expect((await client.getSubnetSummary(64)).status).toBe("unavailable");
    expect((await client.getSubnetSummary(64)).status).toBe("ok");
    expect(requests).toHaveLength(2);
  });

  it("explains a timeout as the free host waking up", async () => {
    const { client } = harness(() => named("TimeoutError", "The operation was aborted due to timeout"), {
      timeoutMs: 10_000,
    });
    const result = await client.getSubnetSummary(64);

    expect(result.status).toBe("unavailable");
    expect(result.status === "unavailable" && result.reason).toMatch(/did not answer within 10 s.*about a minute to wake/);
  });

  it("reports a network failure without throwing", async () => {
    const { client } = harness(() => new TypeError("fetch failed"));
    expect(await client.getSubnetSummary(64)).toEqual({
      status: "unavailable",
      reason: "The chain service could not be reached: fetch failed",
    });
  });

  it("reports an error page that is not JSON", async () => {
    const { client } = harness(() => ({ status: 502, text: "<html>Bad Gateway</html>" }));
    expect(await client.getSubnetSummary(64)).toEqual({
      status: "unavailable",
      reason: "The chain service answered HTTP 502.",
    });
  });

  it("treats a 404 that is not ours as unavailable, not as a missing subnet", async () => {
    const { client } = harness(() => ({ status: 404, body: { detail: "Not Found" } }));
    expect((await client.getSubnetSummary(64)).status).toBe("unavailable");
  });

  it("rejects an answer in the wrong shape and names the field", async () => {
    const { client } = harness(() => ({ body: { ...chainFixture("summary-sn64"), validators: "14" } }));
    const result = await client.getSubnetSummary(64);

    expect(result.status).toBe("unavailable");
    expect(result.status === "unavailable" && result.reason).toMatch(/unexpected shape \(validators:/);
  });

  it("accepts the nulls the service documents", () => {
    const summary = {
      ...chainFixture("summary-sn64"),
      name: null,
      owner: null,
      owner_hotkey: null,
      alpha_price_tao: null,
      total_stake_tao: null,
      top10_validator_stake_share: null,
      hhi_stake: null,
      hhi_incentive: null,
      hhi_incentive_by_coldkey: null,
    };
    expect(chainSubnetSummarySchema.safeParse(summary).success).toBe(true);
  });
});

describe("listSubnets", () => {
  it("returns every subnet on chain", async () => {
    const { client } = harness(recorded);
    const result = await client.listSubnets();

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.data).toHaveLength(137);
    expect(result.data[0]).toEqual({ netuid: 0, name: null, owner: null, tempo: 100, neurons: 64 });
    expect(result.data[64]).toMatchObject({ netuid: 64, name: "Chutes", tempo: 360, neurons: 256 });
  });
});

describe("health", () => {
  it("returns the network and head block", async () => {
    const { client } = harness(recorded);
    expect(await client.health()).toEqual({
      status: "ok",
      data: { ok: true, network: "finney", block: 9688670, reason: null },
    });
  });

  it("is unavailable when the service is up but the chain is not", async () => {
    const { client } = harness(() => ({
      body: { ok: false, network: "finney", block: null, reason: "head_block timed out after 20 s on finney" },
    }));
    expect(await client.health()).toEqual({
      status: "unavailable",
      reason: "The chain could not be read: head_block timed out after 20 s on finney",
    });
  });

  it("is asked every time", async () => {
    const { client, requests } = harness(recorded);
    await client.health();
    await client.health();
    expect(requests).toEqual(["/health", "/health"]);
  });
});

describe("configuration", () => {
  it("is unavailable, with no request, when CHAIN_SERVICE_URL is not set", async () => {
    const previous = process.env.CHAIN_SERVICE_URL;
    delete process.env.CHAIN_SERVICE_URL;
    try {
      const { client, requests } = harness(recorded, { baseUrl: undefined });
      expect(await client.getSubnetSummary(64)).toEqual({
        status: "unavailable",
        reason: "The chain service is not configured (CHAIN_SERVICE_URL is not set).",
      });
      expect(requests).toEqual([]);
    } finally {
      if (previous !== undefined) process.env.CHAIN_SERVICE_URL = previous;
    }
  });

  it("ignores a trailing slash on the base URL", async () => {
    const seen: string[] = [];
    const client = createChainClient({
      baseUrl: `${BASE}/`,
      fetchImpl: async (input) => {
        seen.push(String(input));
        return new Response(JSON.stringify(chainFixture("health")));
      },
    });
    await client.health();
    expect(seen).toEqual([`${BASE}/health`]);
  });
});
