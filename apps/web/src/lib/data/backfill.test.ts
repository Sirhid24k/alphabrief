import { describe, expect, it } from "vitest";

import { createFakeStore } from "../../../test/fake-store";
import { fixture } from "../../../test/fixtures/taostats";
import { runBackfill, selectSubnets, sinceRegistration, type BackfillSource } from "./backfill";
import { mapLatest } from "./taostats-mapping";
import {
  identitySchema,
  metricsSchema,
  poolAggregateSchema,
  poolSchema,
  subnetHistorySchema,
  type TaostatsPool,
} from "./taostats-schemas";

const NOW = new Date("2026-12-10T00:30:00.000Z");
const BLOCK_EMISSION = 500_000_000n;

const latest = mapLatest({
  pools: fixture("pools").data.map((row) => poolSchema.parse(row)),
  metrics: fixture("metrics").data.map((row) => metricsSchema.parse(row)),
  identities: fixture("identities").data.map((row) => identitySchema.parse(row)),
  aggregates: fixture("pools-aggregate").data.map((row) => poolAggregateSchema.parse(row)),
});

const poolHistory = fixture("pools-history").data.map((row) => poolSchema.parse(row));
const sn64Emission = fixture("subnets-history").data.map((row) => subnetHistorySchema.parse(row));

/**
 * A Taostats stand-in built from the recordings. Pool history exists for SN13
 * and SN64, emission history for SN64 only; every other subnet has none.
 */
function fakeSource(overrides: Partial<BackfillSource> = {}) {
  const calls: string[] = [];
  const source: BackfillSource = {
    async listSubnets() {
      calls.push("list");
      return latest;
    },
    async getPoolHistory(netuids) {
      calls.push(`pools:${netuids.join(",")}`);
      return poolHistory.filter((row) => netuids.includes(row.netuid));
    },
    async getEmissionHistory(netuid) {
      calls.push(`emission:${netuid}`);
      return netuid === 64 ? sn64Emission : [];
    },
    async getBlockEmission() {
      calls.push("block-emission");
      return BLOCK_EMISSION;
    },
    ...overrides,
  };
  return { source, calls };
}

describe("selectSubnets", () => {
  it("orders every subnet by market cap, largest first", () => {
    const all = selectSubnets(latest, {});
    const caps = all.map((entry) => Number(entry.snapshot.market_cap_tao));

    expect(all).toHaveLength(137);
    expect(all[0].subnet.netuid).toBe(0);
    expect(caps).toEqual([...caps].sort((a, b) => b - a));
  });

  it("takes the top N without Root", () => {
    const top = selectSubnets(latest, { top: 20 });
    expect(top).toHaveLength(20);
    expect(top.some((entry) => entry.subnet.netuid === 0)).toBe(false);
    expect(top.map((entry) => entry.subnet.netuid)).toEqual(
      selectSubnets(latest, {})
        .filter((entry) => entry.subnet.netuid !== 0)
        .slice(0, 20)
        .map((entry) => entry.subnet.netuid),
    );
  });

  it("takes the named netuids and ignores ones that are not live", () => {
    const chosen = selectSubnets(latest, { netuids: [13, 64, 9999] });
    expect(chosen.map((entry) => entry.subnet.netuid).sort((a, b) => a - b)).toEqual([13, 64]);
  });
});

describe("sinceRegistration", () => {
  const rows = poolHistory.filter((row) => row.netuid === 64);

  it("drops rows from before the netuid was registered to this subnet", () => {
    const kept = sinceRegistration(rows, new Map([[64, "2026-12-08T00:00:00.000Z"]]));
    expect(kept.map((row: TaostatsPool) => row.timestamp.slice(0, 10))).toEqual(["2026-12-08", "2026-12-09"]);
  });

  it("keeps everything when the registration date is unknown or older", () => {
    expect(sinceRegistration(rows, new Map([[64, null]]))).toHaveLength(4);
    expect(sinceRegistration(rows, new Map([[64, "2024-12-21T16:53:12.000Z"]]))).toHaveLength(4);
    expect(sinceRegistration(rows, new Map())).toHaveLength(4);
  });
});

describe("runBackfill", () => {
  const now = () => NOW;

  it("writes prices first, then rewrites each subnet with its emission share", async () => {
    const { source, calls } = fakeSource();
    const { store, subnets, snapshots, writes } = createFakeStore();
    const result = await runBackfill({ source, store, netuids: [64, 13], days: 4, now });

    expect(result).toMatchObject({
      subnets: 2,
      snapshots: 8,
      withEmission: 1,
      minDays: 4,
      maxDays: 4,
      emissionCheck: null,
      dryRun: false,
    });
    // SN64 has the larger market cap, so it is fetched first.
    expect(calls).toEqual(["list", "pools:64,13", "block-emission", "emission:64", "emission:13"]);
    expect(writes).toEqual(["subnets:137", "snapshots:8", "snapshots:4", "snapshots:4"]);

    expect(subnets.size).toBe(137);
    expect(snapshots.size).toBe(8);
    expect(snapshots.get("64@2026-12-06T10:29:48.000Z")).toMatchObject({
      emission_share: "0.070945192",
      alpha_price_tao: "0.058314388",
      net_flow_tao_24h: null,
      validators: null,
    });
    expect(snapshots.get("13@2026-12-06T10:29:48.000Z")?.emission_share).toBeNull();
  });

  it("sizes pool batches to one page of results", async () => {
    const { source, calls } = fakeSource();
    await runBackfill({ source, days: 30, skipEmission: true, now });

    const batches = calls.filter((call) => call.startsWith("pools:")).map((call) => call.split(",").length);
    // 31 rows per subnet over 30 days: 6 subnets fit in a page of 200.
    expect(batches).toHaveLength(Math.ceil(137 / 6));
    expect(Math.max(...batches)).toBe(6);
    expect(batches.reduce((sum, size) => sum + size, 0)).toBe(137);
  });

  it("never asks for more than 20 subnets at once, however short the window", async () => {
    const { source, calls } = fakeSource();
    await runBackfill({ source, days: 1, skipEmission: true, now });

    const batches = calls.filter((call) => call.startsWith("pools:")).map((call) => call.split(",").length);
    expect(Math.max(...batches)).toBe(20);
  });

  it("skips emission history when asked to", async () => {
    const { source, calls } = fakeSource();
    const { store, snapshots } = createFakeStore();
    const result = await runBackfill({ source, store, netuids: [64], days: 4, skipEmission: true, now });

    expect(calls).toEqual(["list", "pools:64"]);
    expect(result.withEmission).toBe(0);
    expect([...snapshots.values()].every((row) => row.emission_share === null)).toBe(true);
  });

  it("leaves emission shares empty when a halving fell inside the window", async () => {
    const { source, calls } = fakeSource({ getBlockEmission: async () => null });
    const { store, snapshots } = createFakeStore();
    const messages: string[] = [];
    const result = await runBackfill({ source, store, netuids: [64], days: 4, now, log: (m) => messages.push(m) });

    expect(calls).not.toContain("emission:64");
    expect(result.withEmission).toBe(0);
    expect(snapshots.size).toBe(4);
    expect(messages.join("\n")).toContain("halving");
  });

  it("drops history older than the subnet's registration", async () => {
    const registeredLate = latest.map((entry) =>
      entry.subnet.netuid === 64
        ? { ...entry, subnet: { ...entry.subnet, registered_at: "2026-12-08T00:00:00.000Z" } }
        : entry,
    );
    const { source } = fakeSource({ listSubnets: async () => registeredLate });
    const { store, snapshots } = createFakeStore();
    const result = await runBackfill({ source, store, netuids: [64], days: 4, now });

    expect(result.snapshots).toBe(2);
    expect([...snapshots.keys()]).toEqual(["64@2026-12-08T10:30:12.000Z", "64@2026-12-09T10:30:12.000Z"]);
  });

  it("checks the shares against the block emission when every subnet is covered", async () => {
    const { source } = fakeSource({
      // Two subnets split the whole block emission between them; the rest get none.
      getEmissionHistory: async (netuid) =>
        netuid === 64 || netuid === 13
          ? sn64Emission.map((row) => ({ ...row, netuid, emission: "250000000", excess_tao: "0" }))
          : [],
    });
    const result = await runBackfill({ source, days: 4, now });

    expect(result.subnets).toBe(137);
    expect(result.emissionCheck).toEqual({ min: 1, max: 1 });
    expect(result.withEmission).toBe(2);
  });

  it("writes nothing on a dry run", async () => {
    const { source } = fakeSource();
    const result = await runBackfill({ source, netuids: [64, 13], days: 4, now });
    expect(result).toMatchObject({ snapshots: 8, dryRun: true });
  });

  it("fails when the selection matches no live subnet", async () => {
    const { source } = fakeSource();
    await expect(runBackfill({ source, netuids: [9999], now })).rejects.toThrow(/No subnet matches/);
  });
});
