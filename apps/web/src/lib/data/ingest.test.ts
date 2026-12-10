import { describe, expect, it } from "vitest";

import { createFakeStore } from "../../../test/fake-store";
import { fixture } from "../../../test/fixtures/taostats";
import { mergeSubnet, runIngest } from "./ingest";
import type { StoredSubnet } from "./store";
import { mapLatest, type SubnetRow } from "./taostats-mapping";
import { identitySchema, metricsSchema, poolAggregateSchema, poolSchema } from "./taostats-schemas";

const NOW = "2026-12-10T00:30:00.000Z";

function recordedLatest() {
  return mapLatest({
    pools: fixture("pools").data.map((row) => poolSchema.parse(row)),
    metrics: fixture("metrics").data.map((row) => metricsSchema.parse(row)),
    identities: fixture("identities").data.map((row) => identitySchema.parse(row)),
    aggregates: fixture("pools-aggregate").data.map((row) => poolAggregateSchema.parse(row)),
  });
}

const incoming: SubnetRow = {
  netuid: 64,
  name: "Chutes",
  symbol: "ش",
  owner_ss58: "5FRYKhbm",
  registered_at: "2024-12-21T16:53:12.000Z",
  github_url: "https://github.com/chutesai/chutes",
  website: "https://chutes.ai",
  x_handle: null,
};

const stored: StoredSubnet = {
  ...incoming,
  // Postgres returns timestamps in this form; it is the same instant.
  registered_at: "2024-12-21T16:53:12+00:00",
  x_handle: "chutes_ai",
  category: "inference",
  updated_at: "2026-12-09T00:30:00.000Z",
};

describe("mergeSubnet", () => {
  it("writes a new subnet as Taostats gives it, with no category", () => {
    expect(mergeSubnet(undefined, incoming, NOW)).toEqual({ ...incoming, category: null, updated_at: NOW });
  });

  it("keeps the stored category and any value Taostats does not have", () => {
    const merged = mergeSubnet(stored, incoming, NOW);
    expect(merged.category).toBe("inference");
    expect(merged.x_handle).toBe("chutes_ai");
    expect(merged.updated_at).toBe(NOW);
  });

  it("lets a value from Taostats replace the stored one", () => {
    const merged = mergeSubnet(stored, { ...incoming, name: "Chutes AI", x_handle: "chutes" }, NOW);
    expect(merged.name).toBe("Chutes AI");
    expect(merged.x_handle).toBe("chutes");
  });

  it("keeps nothing of the old subnet when the netuid was registered again", () => {
    const newcomer: SubnetRow = {
      ...incoming,
      name: "Newcomer",
      registered_at: "2026-12-01T00:00:00.000Z",
      github_url: null,
      website: null,
    };
    expect(mergeSubnet(stored, newcomer, NOW)).toEqual({ ...newcomer, category: null, updated_at: NOW });
  });

  it("does not treat a missing registration date as a new registration", () => {
    const merged = mergeSubnet(stored, { ...incoming, registered_at: null }, NOW);
    expect(merged.category).toBe("inference");
    expect(merged.registered_at).toBe(stored.registered_at);
  });
});

describe("runIngest", () => {
  const source = { listSubnets: async () => recordedLatest() };
  const now = () => new Date(NOW);

  it("upserts every subnet, then writes one snapshot per subnet", async () => {
    const { store, subnets, snapshots, writes } = createFakeStore();
    const result = await runIngest({ source, store, now });

    expect(result).toMatchObject({
      subnets: 137,
      snapshots: 137,
      takenAt: "2026-12-10T00:20:24.000Z",
      dryRun: false,
    });
    // Subnets first: snapshots reference them.
    expect(writes).toEqual(["subnets:137", "snapshots:137"]);
    expect(subnets.get(64)).toMatchObject({ name: "Chutes", category: null, updated_at: NOW });
    expect(snapshots.get("64@2026-12-10T00:20:24.000Z")?.alpha_price_tao).toBe("0.057331478");
  });

  it("adds nothing when the same data is ingested twice", async () => {
    const { store, subnets, snapshots } = createFakeStore();
    await runIngest({ source, store, now });
    await runIngest({ source, store, now });

    expect(subnets.size).toBe(137);
    expect(snapshots.size).toBe(137);
  });

  it("does not erase a category or handle a later session stored", async () => {
    const { store, subnets } = createFakeStore([{ ...stored, owner_ss58: "old-owner" }]);
    await runIngest({ source, store, now });

    expect(subnets.get(64)).toMatchObject({
      category: "inference",
      x_handle: "chutes_ai",
      owner_ss58: "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9",
    });
  });

  it("writes nothing on a dry run", async () => {
    const result = await runIngest({ source, now });
    expect(result).toMatchObject({ subnets: 137, snapshots: 137, dryRun: true });
  });

  it("fails without writing when Taostats returns no subnets", async () => {
    const { store, writes } = createFakeStore();
    await expect(runIngest({ source: { listSubnets: async () => [] }, store, now })).rejects.toThrow(/no subnets/);
    expect(writes).toEqual([]);
  });

  it("does not write snapshots when the subnets write fails", async () => {
    const { store, writes } = createFakeStore();
    store.upsertSubnets = async () => {
      throw new Error("Writing subnets failed: connection refused");
    };
    await expect(runIngest({ source, store, now })).rejects.toThrow("Writing subnets failed");
    expect(writes).toEqual([]);
  });
});
