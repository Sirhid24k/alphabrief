import { describe, expect, it } from "vitest";

import {
  buildExplorer,
  buildSubnetDetail,
  changeOver,
  valueDaysAgo,
  shiftDate,
  sinceRegistration,
  toDailyPoints,
  type SnapshotPoint,
  type SubnetRecord,
} from "./explorer";

const NOW = new Date("2026-12-10T12:00:00Z");

function subnet(netuid: number, overrides: Partial<SubnetRecord> = {}): SubnetRecord {
  return {
    netuid,
    name: `Subnet ${netuid}`,
    symbol: "α",
    owner_ss58: "5Owner",
    registered_at: "2025-01-01T00:00:00Z",
    github_url: null,
    website: null,
    x_handle: null,
    category: null,
    ...overrides,
  };
}

/** A backfilled row: price history only, as Taostats serves it. */
function backfilled(netuid: number, date: string, emissionShare: number | null, extra: Partial<SnapshotPoint> = {}): SnapshotPoint {
  return {
    netuid,
    taken_at: `${date}T10:30:12+00:00`,
    emission_share: emissionShare,
    alpha_price_tao: 0.05,
    market_cap_tao: 1000,
    net_flow_tao_24h: null,
    tao_in_pool: 500,
    validators: null,
    miners: null,
    ...extra,
  };
}

/** A daily ingest row: every column. */
function ingested(netuid: number, takenAt: string, extra: Partial<SnapshotPoint> = {}): SnapshotPoint {
  return {
    netuid,
    taken_at: takenAt,
    emission_share: 0.06,
    alpha_price_tao: 0.057,
    market_cap_tao: 379_479,
    net_flow_tao_24h: -1518.48,
    tao_in_pool: 187_088,
    validators: 14,
    miners: 15,
    ...extra,
  };
}

describe("shiftDate", () => {
  it("moves a date across month and year ends", () => {
    expect(shiftDate("2026-12-10", -7)).toBe("2026-12-03");
    expect(shiftDate("2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("sinceRegistration", () => {
  const rows = [backfilled(7, "2026-11-20", 0.01), backfilled(7, "2026-11-28", 0.02), backfilled(7, "2026-12-05", 0.03)];

  it("drops snapshots from before the current registration", () => {
    expect(sinceRegistration(rows, "2026-11-25T00:00:00Z").map((row) => row.emission_share)).toEqual([0.02, 0.03]);
  });

  it("keeps a snapshot taken at the moment of registration", () => {
    expect(sinceRegistration(rows, "2026-11-28T10:30:12Z")).toHaveLength(2);
  });

  it("keeps everything when the registration date is unknown or unreadable", () => {
    expect(sinceRegistration(rows, null)).toHaveLength(3);
    expect(sinceRegistration(rows, "not a date")).toHaveLength(3);
  });
});

describe("toDailyPoints", () => {
  it("gives one point per UTC day, oldest first, whatever order the rows arrive in", () => {
    const daily = toDailyPoints([backfilled(64, "2026-12-09", 0.03), backfilled(64, "2026-12-07", 0.01), backfilled(64, "2026-12-08", 0.02)]);
    expect(daily.map((point) => [point.date, point.emissionShare])).toEqual([
      ["2026-12-07", 0.01],
      ["2026-12-08", 0.02],
      ["2026-12-09", 0.03],
    ]);
  });

  it("merges a day's rows column by column, keeping the last reading that is not null", () => {
    const [day] = toDailyPoints([
      ingested(64, "2026-12-10T00:54:00+00:00", { emission_share: 0.0687, alpha_price_tao: 0.0571 }),
      ingested(64, "2026-12-10T00:55:00+00:00", { emission_share: 0.0688, alpha_price_tao: 0.0573 }),
      // A backfilled row written later the same day has no flow and no counts.
      backfilled(64, "2026-12-10", 0.0689),
    ]);
    expect(day).toEqual({
      date: "2026-12-10",
      emissionShare: 0.0689,
      alphaPriceTao: 0.05,
      marketCapTao: 1000,
      netFlowTao24h: -1518.48,
      taoInPool: 500,
      validators: 14,
      miners: 15,
    });
  });

  it("puts a snapshot on its UTC day, not the day its offset names", () => {
    const [day] = toDailyPoints([ingested(64, "2026-12-10T00:30:00+01:00")]);
    expect(day.date).toBe("2026-12-09");
  });

  it("keeps a real zero", () => {
    const [day] = toDailyPoints([ingested(1, "2026-12-10T00:55:00Z", { emission_share: 0, net_flow_tao_24h: 0 })]);
    expect(day.emissionShare).toBe(0);
    expect(day.netFlowTao24h).toBe(0);
  });

  it("returns nothing for no snapshots", () => {
    expect(toDailyPoints([])).toEqual([]);
  });
});

describe("changeOver", () => {
  const week = (shares: Array<number | null>) =>
    toDailyPoints(shares.map((share, index) => backfilled(64, shiftDate("2026-12-03", index), share)));

  it("compares the newest day with the day 7 days before it", () => {
    expect(changeOver(week([0.08, 0.09, 0.09, 0.09, 0.09, 0.09, 0.09, 0.06]), "emissionShare", 7)).toBeCloseTo(-0.25, 12);
  });

  it("uses the day before the target when the target day is missing, then the day after", () => {
    const earlier = toDailyPoints([backfilled(64, "2026-12-02", 0.05), backfilled(64, "2026-12-04", 0.2), backfilled(64, "2026-12-10", 0.1)]);
    expect(changeOver(earlier, "emissionShare", 7)).toBe(1);

    const later = toDailyPoints([backfilled(64, "2026-12-04", 0.2), backfilled(64, "2026-12-10", 0.1)]);
    expect(changeOver(later, "emissionShare", 7)).toBe(-0.5);
  });

  it("has no answer when no day near the target has a reading", () => {
    const sparse = toDailyPoints([backfilled(64, "2026-11-20", 0.2), backfilled(64, "2026-12-10", 0.1)]);
    expect(changeOver(sparse, "emissionShare", 7)).toBeNull();
    expect(changeOver(week([null, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1].slice(0, 1)), "emissionShare", 7)).toBeNull();
  });

  it("has no answer when the newest day has no reading", () => {
    expect(changeOver(week([0.08, 0.09, 0.09, 0.09, 0.09, 0.09, 0.09, null]), "emissionShare", 7)).toBeNull();
  });

  it("has no answer for an empty series", () => {
    expect(changeOver([], "emissionShare", 7)).toBeNull();
    expect(valueDaysAgo([], "emissionShare", 7)).toBeNull();
  });

  it("exposes the earlier value it compared against", () => {
    expect(valueDaysAgo(week([0.08, 0.09, 0.09, 0.09, 0.09, 0.09, 0.09, 0.06]), "emissionShare", 7)).toBe(0.08);
  });
});

describe("buildExplorer", () => {
  const history = (netuid: number, shares: number[]) =>
    shares.map((share, index) => backfilled(netuid, shiftDate("2026-12-02", index), share));

  it("builds one row per subnet with its latest figures and 7-day change", () => {
    const snapshots = [
      ...history(64, [0.07, 0.071, 0.071, 0.071, 0.071, 0.071, 0.0709, 0.0683]),
      ingested(64, "2026-12-10T00:55:00+00:00", { emission_share: 0.0688 }),
    ];
    const { rows } = buildExplorer([subnet(64, { name: "Chutes", symbol: "ش" })], snapshots, new Map(), NOW);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      netuid: 64,
      name: "Chutes",
      symbol: "ش",
      emissionShare: 0.0688,
      netFlowTao24h: -1518.48,
      marketCapTao: 379_479,
      alphaPriceTao: 0.057,
      validators: 14,
      miners: 15,
      flags: [],
    });
    // Dec 10 against Dec 3.
    expect(rows[0].emissionShareChange7d).toBeCloseTo((0.0688 - 0.071) / 0.071, 12);
    expect(rows[0].spark).toEqual([0.071, 0.071, 0.071, 0.071, 0.071, 0.0709, 0.0683, 0.0688]);
  });

  it("orders rows by netuid whatever order the subnets arrive in", () => {
    const { rows } = buildExplorer([subnet(64), subnet(1), subnet(13)], [], new Map(), NOW);
    expect(rows.map((row) => row.netuid)).toEqual([1, 13, 64]);
  });

  it("leaves every figure empty for a subnet with no snapshots", () => {
    const { rows } = buildExplorer([subnet(136, { name: null })], [], new Map(), NOW);
    expect(rows[0]).toMatchObject({
      name: null,
      emissionShare: null,
      emissionShareChange7d: null,
      netFlowTao24h: null,
      marketCapTao: null,
      validators: null,
      spark: [],
    });
  });

  it("does not carry a 24-hour flow forward, but does keep the newest neuron counts", () => {
    const snapshots = [ingested(64, "2026-12-09T00:55:00+00:00"), backfilled(64, "2026-12-10", 0.07)];
    const { rows } = buildExplorer([subnet(64)], snapshots, new Map(), NOW);
    expect(rows[0].netFlowTao24h).toBeNull();
    expect(rows[0].validators).toBe(14);
    expect(rows[0].miners).toBe(15);
  });

  it("ignores the history of a previous subnet in a reused netuid", () => {
    const snapshots = [...history(7, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.01, 0.01]), ingested(7, "2026-12-10T00:55:00+00:00", { emission_share: 0.01 })];
    const { rows } = buildExplorer([subnet(7, { registered_at: "2026-12-08T00:00:00Z" })], snapshots, new Map(), NOW);

    // Against the previous owner's 0.5 this would read as a 98% fall.
    expect(rows[0].emissionShareChange7d).toBeNull();
    expect(rows[0].spark).toEqual([0.01, 0.01, 0.01]);
    expect(rows[0].flags.map((flag) => flag.key)).toEqual(["recently_registered"]);
  });

  it("raises the emission flag from the 7-day change", () => {
    const snapshots = [...history(9, [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]), ingested(9, "2026-12-10T00:55:00+00:00", { emission_share: 0.07, net_flow_tao_24h: 5 })];
    const { rows } = buildExplorer([subnet(9)], snapshots, new Map(), NOW);
    expect(rows[0].flags.map((flag) => flag.key)).toEqual(["emission_drop"]);
    expect(rows[0].flags[0].label).toBe("Emission share down 30.0% in 7 days");
  });

  it("does not flag a fall of a share that was already next to nothing", () => {
    // SN13 on Dec 10, 2026: down 41.6% in a week, from 0.0017% of emission.
    const snapshots = [...history(13, [0.0000172, 0.0000172, 0.000016, 0.000015, 0.000014, 0.000012, 0.000011, 0.00001]), ingested(13, "2026-12-10T00:55:00+00:00", { emission_share: 0.00001, net_flow_tao_24h: 5 })];
    const { rows } = buildExplorer([subnet(13)], snapshots, new Map(), NOW);
    expect(rows[0].emissionShareChange7d).toBeCloseTo(-0.4186, 4);
    expect(rows[0].flags).toEqual([]);
  });

  it("raises the outflow flag only for three calendar days in a row", () => {
    const three = [
      ingested(9, "2026-12-08T00:55:00Z", { net_flow_tao_24h: -1 }),
      ingested(9, "2026-12-09T00:55:00Z", { net_flow_tao_24h: -2 }),
      ingested(9, "2026-12-10T00:55:00Z", { net_flow_tao_24h: -3 }),
    ];
    expect(buildExplorer([subnet(9)], three, new Map(), NOW).rows[0].flags.map((flag) => flag.key)).toEqual(["net_outflow_streak"]);

    // The same three readings with a day missing between them are not a streak.
    const gapped = [three[0], { ...three[1], taken_at: "2026-12-07T00:55:00Z" }, three[2]];
    expect(buildExplorer([subnet(9)], gapped, new Map(), NOW).rows[0].flags).toEqual([]);
  });

  it("takes the stored category first, then matches one from the description", () => {
    const descriptions = new Map<number, string | null>([
      [22, "Decentralized search engine"],
      [75, "Blockchain-backed cloud: storage, VMs, and apps"],
      [1, "The general intelligence platform"],
    ]);
    const { rows } = buildExplorer(
      [subnet(1, { name: "Apex" }), subnet(22, { name: "Desearch" }), subnet(75, { name: "Hippius", category: "Storage" })],
      [],
      descriptions,
      NOW,
    );
    expect(rows.map((row) => row.category)).toEqual([null, "Data", "Storage"]);
  });

  it("summarises the whole set", () => {
    const subnets = Array.from({ length: 12 }, (_, index) =>
      subnet(index + 1, { registered_at: index < 2 ? "2026-12-01T00:00:00Z" : "2025-01-01T00:00:00Z" }),
    );
    const snapshots = subnets.map((row, index) =>
      ingested(row.netuid, `2026-12-10T00:${String(index).padStart(2, "0")}:00+00:00`, {
        emission_share: (index + 1) / 100,
        net_flow_tao_24h: index < 5 ? -10 : index === 5 ? null : 10,
      }),
    );
    const { summary } = buildExplorer(subnets, snapshots, new Map(), NOW);

    expect(summary.subnets).toBe(12);
    expect(summary.asOf).toBe("2026-12-10T00:11:00+00:00");
    // The ten largest of 0.01 .. 0.12 are 0.03 .. 0.12.
    expect(summary.top10EmissionShare).toBeCloseTo(0.75, 12);
    expect(summary.netOutflow24h).toBe(5);
    expect(summary.netFlowKnown).toBe(11);
    expect(summary.registeredLast30d).toBe(2);
  });

  it("summarises an empty database without inventing figures", () => {
    expect(buildExplorer([], [], new Map(), NOW).summary).toEqual({
      subnets: 0,
      asOf: null,
      top10EmissionShare: null,
      netOutflow24h: 0,
      netFlowKnown: 0,
      registeredLast30d: 0,
    });
  });
});

describe("buildSubnetDetail", () => {
  const chutes = subnet(64, { name: "Chutes", registered_at: "2024-12-21T16:53:12+00:00" });
  const month = Array.from({ length: 30 }, (_, index) =>
    backfilled(64, shiftDate("2026-11-10", index), 0.07 + index * 0.0001, { alpha_price_tao: 0.05 + index * 0.001 }),
  );

  it("returns 30 days of history, oldest first, with the newest figures", () => {
    const detail = buildSubnetDetail(chutes, [...month, ingested(64, "2026-12-10T00:55:00+00:00")], " Breakthrough Serverless Compute for AI, At Scale. ", NOW);

    expect(detail.daily).toHaveLength(30);
    expect(detail.daily[0].date).toBe("2026-11-11");
    expect(detail.daily[29].date).toBe("2026-12-10");
    expect(detail.asOf).toBe("2026-12-10T00:55:00+00:00");
    expect(detail.latest).toMatchObject({ date: "2026-12-10", emissionShare: 0.06, netFlowTao24h: -1518.48, validators: 14, miners: 15 });
    expect(detail.description).toBe("Breakthrough Serverless Compute for AI, At Scale.");
    expect(detail.category).toBe("Compute");
    expect(detail.ageDays).toBeCloseTo(718.8, 1);
    expect(detail.counts).toEqual({ validators: 14, miners: 15, takenAt: "2026-12-10T00:55:00+00:00" });
  });

  it("reports the 7-day change of each charted figure", () => {
    const detail = buildSubnetDetail(chutes, month, null, NOW);
    // Dec 9 against Dec 2: index 29 against index 22.
    expect(detail.change7d.alphaPriceTao).toBeCloseTo((0.079 - 0.072) / 0.072, 9);
    expect(detail.change7d.marketCapTao).toBe(0);
    expect(detail.change7d.taoInPool).toBe(0);
  });

  it("has no counts to cross-check when no ingest row exists", () => {
    const detail = buildSubnetDetail(chutes, month, null, NOW);
    expect(detail.counts).toBeNull();
    expect(detail.latest?.validators).toBeNull();
  });

  it("takes the counts from the newest reading that has them", () => {
    const detail = buildSubnetDetail(
      chutes,
      [ingested(64, "2026-12-08T00:55:00Z", { validators: 13, miners: 16 }), backfilled(64, "2026-12-09", 0.07)],
      null,
      NOW,
    );
    expect(detail.counts).toEqual({ validators: 13, miners: 16, takenAt: "2026-12-08T00:55:00Z" });
    expect(detail.latest).toMatchObject({ date: "2026-12-09", validators: 13, miners: 16, netFlowTao24h: null });
  });

  it("starts the history at the registration of a reused netuid", () => {
    const detail = buildSubnetDetail(subnet(7, { registered_at: "2026-12-05T00:00:00Z" }), month.map((row) => ({ ...row, netuid: 7 })), null, NOW);
    expect(detail.daily.map((point) => point.date)).toEqual(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(detail.flags.map((flag) => flag.key)).toEqual(["recently_registered"]);
  });

  it("handles a subnet with no snapshots at all", () => {
    const detail = buildSubnetDetail(subnet(136, { name: null, registered_at: "2026-12-09T16:32:00+00:00" }), [], null, NOW);
    expect(detail).toMatchObject({ asOf: null, latest: null, daily: [], counts: null, description: null, category: null });
    expect(detail.change7d).toEqual({ emissionShare: null, alphaPriceTao: null, marketCapTao: null, taoInPool: null });
    expect(detail.flags.map((flag) => flag.label)).toEqual(["Registered in the last day"]);
  });
});
