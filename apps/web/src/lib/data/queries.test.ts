import { describe, expect, it } from "vitest";

import type { SnapshotPoint, SubnetRecord } from "./explorer";
import { loadExplorer, loadSubnetDetail, parseNetuid, windowStart, type ExplorerSource } from "./queries";

const NOW = new Date("2026-12-10T12:00:00Z");

function subnet(netuid: number, name: string): SubnetRecord {
  return {
    netuid,
    name,
    symbol: "α",
    owner_ss58: "5Owner",
    registered_at: "2025-01-01T00:00:00Z",
    github_url: null,
    website: null,
    x_handle: null,
    category: null,
  };
}

function snapshot(netuid: number, takenAt: string, emissionShare: number): SnapshotPoint {
  return {
    netuid,
    taken_at: takenAt,
    emission_share: emissionShare,
    alpha_price_tao: 0.05,
    market_cap_tao: 1000,
    net_flow_tao_24h: 12,
    tao_in_pool: 500,
    validators: 14,
    miners: 15,
  };
}

interface FakeData {
  subnets: SubnetRecord[];
  snapshots: SnapshotPoint[];
  descriptions: Array<{ netuid: number; taken_at: string; description: string | null }>;
}

/** An in-memory `ExplorerSource` that records what it was asked. */
function fakeSource(data: Partial<FakeData> = {}, failing: Partial<Record<keyof ExplorerSource, string>> = {}) {
  const store: FakeData = { subnets: [], snapshots: [], descriptions: [], ...data };
  const calls: string[] = [];
  const guard = (method: keyof ExplorerSource) => {
    if (failing[method]) throw new Error(failing[method]);
  };
  const forSubnet = <T extends { netuid: number }>(rows: T[], netuid?: number) =>
    netuid === undefined ? rows : rows.filter((row) => row.netuid === netuid);

  const source: ExplorerSource = {
    async subnets() {
      calls.push("subnets");
      guard("subnets");
      return store.subnets;
    },
    async subnet(netuid) {
      calls.push(`subnet:${netuid}`);
      guard("subnet");
      return store.subnets.find((row) => row.netuid === netuid) ?? null;
    },
    async newestSnapshotAt(netuid) {
      calls.push(`newest:${netuid ?? "all"}`);
      guard("newestSnapshotAt");
      const times = forSubnet(store.snapshots, netuid).map((row) => row.taken_at);
      return times.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
    },
    async snapshotsSince(sinceIso, netuid) {
      calls.push(`snapshots:${sinceIso}:${netuid ?? "all"}`);
      guard("snapshotsSince");
      return forSubnet(store.snapshots, netuid).filter((row) => Date.parse(row.taken_at) >= Date.parse(sinceIso));
    },
    async descriptionsSince(sinceIso, netuid) {
      calls.push(`descriptions:${sinceIso}:${netuid ?? "all"}`);
      guard("descriptionsSince");
      return forSubnet(store.descriptions, netuid)
        .filter((row) => Date.parse(row.taken_at) >= Date.parse(sinceIso))
        .sort((a, b) => Date.parse(b.taken_at) - Date.parse(a.taken_at));
    },
  };
  return { source, calls };
}

describe("windowStart", () => {
  it("is midnight UTC the given number of days before the day of the timestamp", () => {
    expect(windowStart("2026-12-10T00:55:00+00:00", 8)).toBe("2026-12-02T00:00:00.000Z");
    expect(windowStart("2026-12-10T23:59:59Z", 0)).toBe("2026-12-10T00:00:00.000Z");
  });

  it("uses the UTC day of a timestamp written with an offset", () => {
    expect(windowStart("2026-12-10T00:30:00+01:00", 0)).toBe("2026-12-09T00:00:00.000Z");
  });
});

describe("parseNetuid", () => {
  it("reads a whole number in the chain's range", () => {
    expect(parseNetuid("0")).toBe(0);
    expect(parseNetuid("64")).toBe(64);
    expect(parseNetuid("65535")).toBe(65_535);
  });

  it.each(["", "abc", "64abc", "-1", "6.4", " 64", "65536", "999999", "0x40", "1e2"])("rejects %j", (segment) => {
    expect(parseNetuid(segment)).toBeNull();
  });
});

describe("loadExplorer", () => {
  it("reports the database as not configured when there is no source", async () => {
    const result = await loadExplorer(null, NOW);
    expect(result).toEqual({
      status: "unavailable",
      reason: "The database is not configured (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are not set).",
    });
  });

  it("reads a 9-day window ending on the day of the newest snapshot", async () => {
    const { source, calls } = fakeSource({
      subnets: [subnet(64, "Chutes"), subnet(22, "Desearch")],
      snapshots: [
        snapshot(64, "2026-12-10T00:55:00+00:00", 0.0688),
        snapshot(64, "2026-12-03T10:30:12+00:00", 0.071),
        // Outside the window: must not be asked for, and must not appear.
        snapshot(64, "2026-12-01T10:30:12+00:00", 0.5),
        snapshot(22, "2026-12-10T00:55:00+00:00", 0.01),
      ],
      descriptions: [
        { netuid: 22, taken_at: "2026-12-10T00:55:00+00:00", description: "Decentralized search engine" },
        { netuid: 22, taken_at: "2026-12-09T00:55:00+00:00", description: "An older description about video" },
      ],
    });

    const result = await loadExplorer(source, NOW);
    if (result.status !== "ok") throw new Error("expected ok");

    expect(calls).toContain("snapshots:2026-12-02T00:00:00.000Z:all");
    expect(calls).toContain("descriptions:2026-12-08T00:00:00.000Z:all");

    const [desearch, chutes] = result.data.rows;
    expect(desearch).toMatchObject({ netuid: 22, category: "Data", emissionShare: 0.01 });
    expect(chutes.emissionShare).toBe(0.0688);
    expect(chutes.emissionShareChange7d).toBeCloseTo((0.0688 - 0.071) / 0.071, 12);
    expect(chutes.spark).toEqual([0.071, 0.0688]);
    expect(result.data.summary.asOf).toBe("2026-12-10T00:55:00+00:00");
  });

  it("anchors the window on the newest snapshot, not on today, so a stale database still shows its last figures", async () => {
    const { source, calls } = fakeSource({
      subnets: [subnet(64, "Chutes")],
      snapshots: [snapshot(64, "2026-11-01T00:55:00+00:00", 0.07)],
    });
    const result = await loadExplorer(source, NOW);
    if (result.status !== "ok") throw new Error("expected ok");

    expect(calls).toContain("snapshots:2026-10-24T00:00:00.000Z:all");
    expect(result.data.rows[0].emissionShare).toBe(0.07);
    expect(result.data.summary.asOf).toBe("2026-11-01T00:55:00+00:00");
  });

  it("lists the subnets with empty figures when no snapshot exists yet", async () => {
    const { source, calls } = fakeSource({ subnets: [subnet(64, "Chutes")] });
    const result = await loadExplorer(source, NOW);
    if (result.status !== "ok") throw new Error("expected ok");

    expect(result.data.rows).toHaveLength(1);
    expect(result.data.rows[0].emissionShare).toBeNull();
    expect(calls.some((call) => call.startsWith("snapshots:"))).toBe(false);
  });

  it("returns an empty list, not an error, for an empty database", async () => {
    const result = await loadExplorer(fakeSource().source, NOW);
    expect(result).toMatchObject({ status: "ok", data: { rows: [], summary: { subnets: 0, asOf: null } } });
  });

  it("still loads when only the descriptions cannot be read", async () => {
    const { source } = fakeSource(
      { subnets: [subnet(22, "Desearch")], snapshots: [snapshot(22, "2026-12-10T00:55:00+00:00", 0.01)] },
      { descriptionsSince: "permission denied" },
    );
    const result = await loadExplorer(source, NOW);
    if (result.status !== "ok") throw new Error("expected ok");
    // No description, so no keyword match: the name alone says nothing.
    expect(result.data.rows[0]).toMatchObject({ netuid: 22, category: null, emissionShare: 0.01 });
  });

  it.each(["subnets", "newestSnapshotAt", "snapshotsSince"] as const)(
    "reports the reason, and does not throw, when %s fails",
    async (method) => {
      const { source } = fakeSource(
        { subnets: [subnet(64, "Chutes")], snapshots: [snapshot(64, "2026-12-10T00:55:00+00:00", 0.07)] },
        { [method]: "Reading snapshots failed: fetch failed" },
      );
      await expect(loadExplorer(source, NOW)).resolves.toEqual({
        status: "unavailable",
        reason: "Reading snapshots failed: fetch failed",
      });
    },
  );
});

describe("loadSubnetDetail", () => {
  const data = {
    subnets: [subnet(64, "Chutes"), subnet(13, "Data Universe")],
    snapshots: [
      snapshot(64, "2026-12-10T00:55:00+00:00", 0.0688),
      snapshot(64, "2026-11-11T10:30:12+00:00", 0.07),
      // One day before the 30-day window.
      snapshot(64, "2026-11-10T10:30:12+00:00", 0.9),
      snapshot(13, "2026-12-10T00:55:00+00:00", 0.02),
    ],
    descriptions: [
      { netuid: 64, taken_at: "2026-12-10T00:55:00+00:00", description: null },
      { netuid: 64, taken_at: "2026-12-10T00:54:00+00:00", description: "Breakthrough Serverless Compute for AI, At Scale." },
      { netuid: 13, taken_at: "2026-12-10T00:55:00+00:00", description: "Scraping the world's social media data" },
    ],
  };

  it("reads 30 days of one subnet's snapshots and nobody else's", async () => {
    const { source, calls } = fakeSource(data);
    const result = await loadSubnetDetail(64, source, NOW);
    if (result.status !== "ok" || !result.data) throw new Error("expected a subnet");

    expect(calls).toContain("snapshots:2026-11-11T00:00:00.000Z:64");
    expect(result.data.subnet.name).toBe("Chutes");
    expect(result.data.daily.map((point) => point.date)).toEqual(["2026-11-11", "2026-12-10"]);
    expect(result.data.latest?.emissionShare).toBe(0.0688);
  });

  it("uses the newest description that is not empty", async () => {
    const result = await loadSubnetDetail(64, fakeSource(data).source, NOW);
    if (result.status !== "ok" || !result.data) throw new Error("expected a subnet");
    expect(result.data.description).toBe("Breakthrough Serverless Compute for AI, At Scale.");
    expect(result.data.category).toBe("Compute");
  });

  it("answers ok with no data for a netuid that is not stored", async () => {
    await expect(loadSubnetDetail(999, fakeSource(data).source, NOW)).resolves.toEqual({ status: "ok", data: null });
  });

  it("returns the subnet with no history when it has no snapshot yet", async () => {
    const { source } = fakeSource({ subnets: [subnet(136, "New")] });
    const result = await loadSubnetDetail(136, source, NOW);
    if (result.status !== "ok" || !result.data) throw new Error("expected a subnet");
    expect(result.data).toMatchObject({ latest: null, daily: [], counts: null });
  });

  it("reports the reason, and does not throw, when the database fails", async () => {
    const { source } = fakeSource(data, { subnet: "Reading subnet 64 failed: timeout" });
    await expect(loadSubnetDetail(64, source, NOW)).resolves.toEqual({
      status: "unavailable",
      reason: "Reading subnet 64 failed: timeout",
    });
  });

  it("reports the database as not configured when there is no source", async () => {
    expect((await loadSubnetDetail(64, null, NOW)).status).toBe("unavailable");
  });
});
