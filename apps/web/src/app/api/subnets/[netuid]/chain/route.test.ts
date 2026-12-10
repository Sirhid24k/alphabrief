import { beforeEach, describe, expect, it, vi } from "vitest";

import { chainFixture } from "../../../../../../test/fixtures/chain";

const getSubnetSummary = vi.hoisted(() => vi.fn());
const loadSubnetDetail = vi.hoisted(() => vi.fn());
/** The options the route built its chain client with. It does so once, when the module loads. */
const clientOptions = vi.hoisted(() => [] as unknown[]);
const createChainClient = vi.hoisted(() => (options: unknown) => {
  clientOptions.push(options);
  return { getSubnetSummary };
});

vi.mock("@/lib/data/chain", () => ({ createChainClient }));
vi.mock("@/lib/data/queries", async (original) => ({
  ...(await original<typeof import("@/lib/data/queries")>()),
  loadSubnetDetail,
}));

import { GET } from "./route";

const OWNER = "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9";

function call(segment: string) {
  return GET(new Request(`https://alphabrief.test/api/subnets/${segment}/chain`), {
    params: Promise.resolve({ netuid: segment }),
  });
}

beforeEach(() => {
  getSubnetSummary.mockReset();
  loadSubnetDetail.mockReset();
  getSubnetSummary.mockResolvedValue({ status: "ok", data: chainFixture("summary-sn64") });
  loadSubnetDetail.mockResolvedValue({
    status: "ok",
    data: {
      subnet: { netuid: 64, name: "Chutes", owner_ss58: OWNER },
      counts: { validators: 14, miners: 15, takenAt: "2026-12-10T00:55:00+00:00" },
    },
  });
});

describe("GET /api/subnets/{netuid}/chain", () => {
  it("cuts the chain read off before a serverless function would time out", () => {
    expect(clientOptions).toEqual([{ timeoutMs: 8_000 }]);
  });

  it("answers with the cross-check and lets a good answer be cached for 5 minutes", async () => {
    const response = await call("64");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=300, stale-while-revalidate=600");

    const body = await response.json();
    expect(body.netuid).toBe(64);
    expect(body.check.overall).toBe("match");
    expect(body.taostats).toEqual({ validators: 14, miners: 15, owner: OWNER, takenAt: "2026-12-10T00:55:00+00:00" });
    expect(body.chain.data.top10_validator_stake_share).toBeCloseTo(0.9886, 4);
    expect(getSubnetSummary).toHaveBeenCalledWith(64);
    expect(loadSubnetDetail).toHaveBeenCalledWith(64);
  });

  it("answers 200 and is not cached when the chain service is asleep", async () => {
    getSubnetSummary.mockResolvedValue({ status: "unavailable", reason: "The chain service did not answer within 8 s." });
    const response = await call("64");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.check.overall).toBe("unavailable");
    expect(body.chain).toEqual({ status: "unavailable", reason: "The chain service did not answer within 8 s." });
    expect(body.taostats.validators).toBe(14);
  });

  it("still answers when the database is down, with only the chain side", async () => {
    loadSubnetDetail.mockResolvedValue({ status: "unavailable", reason: "fetch failed" });
    const body = await (await call("64")).json();
    expect(body.taostats).toBeNull();
    expect(body.chain.status).toBe("ok");
    expect(body.check.overall).toBe("unavailable");
  });

  it("reports a subnet that is stored but not on chain as a mismatch, uncached", async () => {
    getSubnetSummary.mockResolvedValue({ status: "not_found", reason: "Subnet 64 does not exist on finney." });
    const response = await call("64");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await response.json()).check.overall).toBe("mismatch");
  });

  it.each(["abc", "-1", "6.4", "70000", "64;drop"])("rejects the netuid %j without calling anything", async (segment) => {
    const response = await call(segment);
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      error: "invalid_netuid",
      reason: "The netuid must be a whole number from 0 to 65535.",
    });
    expect(getSubnetSummary).not.toHaveBeenCalled();
    expect(loadSubnetDetail).not.toHaveBeenCalled();
  });
});
