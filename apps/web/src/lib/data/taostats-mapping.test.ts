import { describe, expect, it } from "vitest";

import { fixture } from "../../../test/fixtures/taostats";
import {
  extractXHandle,
  mapHistory,
  mapLatest,
  netFlowTao,
  normalizeGithubUrl,
  normalizeUrl,
  raoToTao,
  ratio,
  shiftDecimalLeft,
  subnetEmissionRao,
} from "./taostats-mapping";
import {
  identitySchema,
  metricsSchema,
  poolAggregateSchema,
  poolSchema,
  subnetHistorySchema,
} from "./taostats-schemas";

function latestLists() {
  return {
    pools: fixture("pools").data.map((row) => poolSchema.parse(row)),
    metrics: fixture("metrics").data.map((row) => metricsSchema.parse(row)),
    identities: fixture("identities").data.map((row) => identitySchema.parse(row)),
    aggregates: fixture("pools-aggregate").data.map((row) => poolAggregateSchema.parse(row)),
  };
}

const identity = (fields: Partial<Parameters<typeof extractXHandle>[0]>) => ({
  twitter: null,
  additional: null,
  subnet_contact: null,
  description: null,
  ...fields,
});

describe("raoToTao", () => {
  it("moves the decimal point nine places without rounding", () => {
    expect(raoToTao("187089335816892")).toBe("187089.335816892");
    expect(raoToTao("1000000000")).toBe("1");
    expect(raoToTao("500000")).toBe("0.0005");
    expect(raoToTao("1")).toBe("0.000000001");
    expect(raoToTao("0")).toBe("0");
  });

  it("keeps a fraction of a RAO, as market caps have", () => {
    expect(raoToTao("379475226175878.504710354")).toBe("379475.226175878504710354");
    expect(raoToTao("6894908662560887.000000000")).toBe("6894908.662560887");
  });

  it("keeps every digit of a value above 2^53", () => {
    expect(raoToTao("11813149806762676")).toBe("11813149.806762676");
  });

  it("handles negative amounts and never writes -0", () => {
    expect(raoToTao("-1513650972862")).toBe("-1513.650972862");
    expect(raoToTao("-0")).toBe("0");
    expect(shiftDecimalLeft("-5", 2)).toBe("-0.05");
  });
});

describe("ratio", () => {
  it("divides exactly and truncates to 12 places", () => {
    expect(ratio(34402594n, 499999920n)).toBe("0.068805199008");
    expect(ratio(1n, 2n)).toBe("0.5");
    expect(ratio(0n, 5n)).toBe("0");
    expect(ratio(5n, 5n)).toBe("1");
  });

  it("is null when there is nothing to divide by", () => {
    expect(ratio(1n, 0n)).toBeNull();
    expect(ratio(-1n, 5n)).toBeNull();
  });
});

describe("subnetEmissionRao and netFlowTao", () => {
  it("adds the pool injection and the chain buy", () => {
    expect(subnetEmissionRao({ emission: "7343098", excess_tao: "27059496" })).toBe(34402594n);
    expect(subnetEmissionRao({ emission: "7343098", excess_tao: null })).toBe(7343098n);
    expect(subnetEmissionRao({ emission: null, excess_tao: null })).toBeNull();
  });

  it("is TAO bought minus TAO sold, negative when TAO left the pool", () => {
    expect(netFlowTao({ tao_buy_volume_24_hr: "198295288712", tao_sell_volume_24_hr: "1711946261574" })).toBe(
      "-1513.650972862",
    );
    expect(netFlowTao({ tao_buy_volume_24_hr: "3000000000", tao_sell_volume_24_hr: "1000000000" })).toBe("2");
  });
});

describe("normalizeUrl and normalizeGithubUrl", () => {
  it("keeps a full URL as the owner wrote it", () => {
    expect(normalizeUrl(" https://chutes.ai ")).toBe("https://chutes.ai");
    expect(normalizeUrl("https://www.vantanetwork.io/")).toBe("https://www.vantanetwork.io/");
  });

  it("adds https:// when the scheme is missing", () => {
    expect(normalizeUrl("blockmachine.io")).toBe("https://blockmachine.io");
    expect(normalizeUrl("www.yanez.ai")).toBe("https://www.yanez.ai");
  });

  it("returns null for text that is not a web address", () => {
    expect(normalizeUrl(null)).toBeNull();
    expect(normalizeUrl("")).toBeNull();
    expect(normalizeUrl("coming soon")).toBeNull();
    expect(normalizeUrl("localhost")).toBeNull();
  });

  it("expands the short owner/repo form", () => {
    expect(normalizeGithubUrl("roa-network/roa-subnet")).toBe("https://github.com/roa-network/roa-subnet");
    expect(normalizeGithubUrl("https://github.com/chutesai/chutes")).toBe("https://github.com/chutesai/chutes");
    expect(normalizeGithubUrl(null)).toBeNull();
  });
});

describe("extractXHandle", () => {
  it("reads a handle from the twitter field, with or without @", () => {
    expect(extractXHandle(identity({ twitter: "@chutes_ai" }))).toBe("chutes_ai");
    expect(extractXHandle(identity({ twitter: "chutes_ai" }))).toBe("chutes_ai");
    expect(extractXHandle(identity({ twitter: "https://twitter.com/chutes_ai" }))).toBe("chutes_ai");
  });

  it("reads a handle from a link in additional, contact or description", () => {
    expect(extractXHandle(identity({ additional: "https://x.com/danilabsai" }))).toBe("danilabsai");
    expect(extractXHandle(identity({ subnet_contact: "DM us (https://x.com/TerzaInference)" }))).toBe("TerzaInference");
    expect(extractXHandle(identity({ description: "News on www.x.com/lium_io." }))).toBe("lium_io");
  });

  it("does not mistake another site for x.com", () => {
    expect(extractXHandle(identity({ additional: "https://www.dropbox.com/scl/fi/logo.svg" }))).toBeNull();
    expect(extractXHandle(identity({ additional: "https://netflix.com/title" }))).toBeNull();
  });

  it("skips x.com pages that are not accounts", () => {
    expect(extractXHandle(identity({ additional: "https://x.com/intent/follow https://x.com/reaxlabs" }))).toBe(
      "reaxlabs",
    );
    expect(extractXHandle(identity({ additional: "https://x.com/home" }))).toBeNull();
  });

  it("guesses nothing from a bare @name outside the twitter field", () => {
    expect(extractXHandle(identity({ subnet_contact: "@someone on Discord" }))).toBeNull();
    expect(extractXHandle(identity({}))).toBeNull();
  });
});

describe("mapLatest on the recorded lists", () => {
  const latest = mapLatest(latestLists());
  const bySubnet = new Map(latest.map((entry) => [entry.subnet.netuid, entry]));

  it("returns one entry per live subnet, ordered by netuid", () => {
    expect(latest).toHaveLength(137);
    expect(latest.map((entry) => entry.subnet.netuid)).toEqual(Array.from({ length: 137 }, (_, i) => i));
  });

  it("maps SN64 Chutes to the subnets columns", () => {
    expect(bySubnet.get(64)?.subnet).toEqual({
      netuid: 64,
      name: "Chutes",
      symbol: "ش",
      owner_ss58: "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9",
      registered_at: "2024-12-21T16:53:12.000Z",
      github_url: "https://github.com/chutesai/chutes",
      website: "https://chutes.ai",
      x_handle: null,
    });
  });

  it("maps SN64 Chutes to the snapshots columns, in TAO", () => {
    const { raw, ...columns } = bySubnet.get(64)!.snapshot;
    expect(columns).toEqual({
      netuid: 64,
      taken_at: "2026-12-10T00:20:24.000Z",
      emission_share: "0.068805199008",
      alpha_price_tao: "0.057331478",
      market_cap_tao: "379475.226175878504710354",
      net_flow_tao_24h: "-1513.650972862",
      tao_in_pool: "187089.335816892",
      validators: 14,
      miners: 15,
    });
    expect(Object.keys(raw)).toEqual(["pool", "metrics", "aggregate", "identity"]);
  });

  it("keeps the Taostats rows unchanged in raw", () => {
    const { raw } = bySubnet.get(64)!.snapshot;
    expect(raw.pool).toEqual(fixture("pools").data[64]);
    expect(raw.metrics).toEqual(fixture("metrics").data[64]);
    expect(raw.identity).toEqual(fixture("identities").data[64]);
    expect(raw.aggregate).toEqual(fixture("pools-aggregate").data[64]);
  });

  it("maps Root (netuid 0), which has a price of 1 and no emission", () => {
    const root = bySubnet.get(0)!;
    expect(root.subnet.name).toBe("Root");
    expect(root.snapshot.alpha_price_tao).toBe("1.000000000");
    expect(root.snapshot.emission_share).toBe("0");
    expect(root.snapshot.market_cap_tao).toBe("6894908.662560887");
    expect(root.snapshot.tao_in_pool).toBe("5626953.445177798");
    expect(root.snapshot.net_flow_tao_24h).toBe("-2624.11378021");
  });

  it("makes the emission shares of all subnets add up to 1", () => {
    const total = latest.reduce((sum, entry) => sum + Number(entry.snapshot.emission_share), 0);
    expect(total).toBeCloseTo(1, 9);
    expect(latest.every((entry) => entry.snapshot.emission_share !== null)).toBe(true);
  });

  it("stores no name for a subnet with no on-chain identity", () => {
    const unnamed = latest.filter((entry) => entry.subnet.name === null).map((entry) => entry.subnet.netuid);
    expect(unnamed).toEqual([16, 59, 109, 134, 136]);
  });

  it("finds the X handles the owners published, and no others", () => {
    const handles = Object.fromEntries(
      latest.filter((entry) => entry.subnet.x_handle).map((entry) => [entry.subnet.netuid, entry.subnet.x_handle]),
    );
    expect(handles).toEqual({
      2: "danilabsai",
      12: "Horde_ecosystem",
      27: "KommsApp",
      39: "kokoahdotcom",
      49: "nepher_robotics",
      51: "lium_io",
      87: "willobrien",
      88: "Investing88ai",
      90: "KubeTEEAI",
      92: "reaxlabs",
      99: "axonry_ai",
      103: "TerzaInference",
      114: "bitts_io",
      127: "zils_ai",
      132: "kitaniai",
    });
  });

  it("repairs the URLs that lack a scheme or a host", () => {
    expect(bySubnet.get(57)?.subnet.github_url).toBe("https://github.com/roa-network/roa-subnet");
    expect(bySubnet.get(19)?.subnet.website).toBe("https://blockmachine.io");
    expect(bySubnet.get(128)?.subnet.website).toBe("https://ByteLeap.ai");
  });
});

describe("mapLatest when a list is incomplete", () => {
  it("still returns the subnet, with nulls for what the missing list feeds", () => {
    const lists = latestLists();
    const latest = mapLatest({
      ...lists,
      metrics: lists.metrics.filter((row) => row.netuid !== 64),
      aggregates: lists.aggregates.filter((row) => row.netuid !== 64),
    });
    const sn64 = latest.find((entry) => entry.subnet.netuid === 64)!;

    expect(latest).toHaveLength(137);
    expect(sn64.subnet.name).toBe("Chutes");
    expect(sn64.subnet.owner_ss58).toBeNull();
    expect(sn64.snapshot.alpha_price_tao).toBe("0.057331478");
    expect(sn64.snapshot.emission_share).toBeNull();
    expect(sn64.snapshot.net_flow_tao_24h).toBeNull();
    expect(sn64.snapshot.validators).toBeNull();
    expect(sn64.snapshot.raw.metrics).toBeNull();
  });

  it("uses the metrics time when the pool row is missing", () => {
    const lists = latestLists();
    const latest = mapLatest({ ...lists, pools: lists.pools.filter((row) => row.netuid !== 64) });
    const sn64 = latest.find((entry) => entry.subnet.netuid === 64)!;

    expect(sn64.snapshot.taken_at).toBe("2026-12-10T00:17:48.000Z");
    expect(sn64.snapshot.alpha_price_tao).toBeNull();
    expect(sn64.snapshot.validators).toBe(14);
    expect(sn64.subnet.symbol).toBeNull();
  });

  it("returns nothing for empty lists", () => {
    expect(mapLatest({ pools: [], metrics: [], identities: [], aggregates: [] })).toEqual([]);
  });
});

describe("mapHistory on the recorded history", () => {
  const pools = fixture("pools-history").data.map((row) => poolSchema.parse(row));
  const emissions = fixture("subnets-history").data.map((row) => subnetHistorySchema.parse(row));
  const rows = mapHistory(pools, emissions, 500_000_000n);

  it("returns one row per subnet per day, ordered by subnet then time", () => {
    expect(rows.map((row) => `${row.netuid}@${row.taken_at.slice(0, 10)}`)).toEqual([
      "13@2026-12-06",
      "13@2026-12-07",
      "13@2026-12-08",
      "13@2026-12-09",
      "64@2026-12-06",
      "64@2026-12-07",
      "64@2026-12-08",
      "64@2026-12-09",
    ]);
  });

  it("joins emission to the pool row of the same block", () => {
    const { raw, ...columns } = rows[4];
    expect(columns).toEqual({
      netuid: 64,
      taken_at: "2026-12-06T10:29:48.000Z",
      // (7468082 + 28004514) / 500000000
      emission_share: "0.070945192",
      alpha_price_tao: "0.058314388",
      market_cap_tao: "384357.149947577048448756",
      net_flow_tao_24h: null,
      tao_in_pool: "188494.335513736",
      validators: null,
      miners: null,
    });
    expect(raw.pool).toEqual(fixture("pools-history").data[4]);
    expect(raw.history).toEqual(fixture("subnets-history").data[0]);
  });

  it("leaves emission_share empty where no emission row was fetched", () => {
    expect(rows.slice(0, 4).every((row) => row.emission_share === null && row.raw.history === null)).toBe(true);
    expect(rows[0].alpha_price_tao).toBe("0.003514092");
  });

  it("leaves emission_share empty when the block emission is unknown", () => {
    const withoutTotal = mapHistory(pools, emissions, null);
    expect(withoutTotal.every((row) => row.emission_share === null)).toBe(true);
    expect(withoutTotal[4].raw.history).not.toBeNull();
  });
});
