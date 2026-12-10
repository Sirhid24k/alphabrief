import { describe, expect, it } from "vitest";

import { DEFAULT_FLAG_THRESHOLDS, flags, pctChange, trend } from "./metrics";

describe("pctChange", () => {
  it("returns the change as a fraction of the starting value", () => {
    expect(pctChange(100, 125)).toBe(0.25);
    expect(pctChange(100, 50)).toBe(-0.5);
    expect(pctChange(0.08, 0.06)).toBeCloseTo(-0.25, 12);
  });

  it("is zero when nothing moved", () => {
    expect(pctChange(7, 7)).toBe(0);
  });

  it("measures against the size of a negative start, so less negative is up", () => {
    expect(pctChange(-4, -2)).toBe(0.5);
    expect(pctChange(-4, -6)).toBe(-0.5);
    expect(pctChange(-10, 10)).toBe(2);
  });

  it("has no answer from a zero start", () => {
    expect(pctChange(0, 5)).toBeNull();
    expect(pctChange(0, 0)).toBeNull();
  });

  it("has no answer when a value is missing or not a number", () => {
    expect(pctChange(null, 5)).toBeNull();
    expect(pctChange(5, undefined)).toBeNull();
    expect(pctChange(Number.NaN, 5)).toBeNull();
    expect(pctChange(5, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("trend", () => {
  it("reads the direction from the first and last values", () => {
    expect(trend([1, 1.5, 2])).toEqual({ direction: "up", change: 1, from: 1, to: 2, points: 3 });
    expect(trend([2, 1.5, 1])).toMatchObject({ direction: "down", change: -0.5 });
  });

  it("calls a change inside the band flat", () => {
    expect(trend([100, 120, 101])).toMatchObject({ direction: "flat", change: 0.01 });
    expect(trend([100, 99])).toMatchObject({ direction: "flat" });
  });

  it("takes the band as an option", () => {
    expect(trend([100, 101], { flatBand: 0.005 })).toMatchObject({ direction: "up" });
    expect(trend([100, 109], { flatBand: 0.1 })).toMatchObject({ direction: "flat" });
  });

  it("treats a change exactly on the band as a move", () => {
    expect(trend([100, 102])).toMatchObject({ direction: "up" });
    expect(trend([100, 98])).toMatchObject({ direction: "down" });
  });

  it("skips missing values", () => {
    expect(trend([null, 10, undefined, Number.NaN, 20, null])).toEqual({
      direction: "up",
      change: 1,
      from: 10,
      to: 20,
      points: 2,
    });
  });

  it("has no answer with fewer than two values", () => {
    expect(trend([])).toBeNull();
    expect(trend([5])).toBeNull();
    expect(trend([null, 5, null])).toBeNull();
  });

  it("still gives a direction when the series starts at zero", () => {
    expect(trend([0, 3])).toEqual({ direction: "up", change: null, from: 0, to: 3, points: 2 });
    expect(trend([0, -3])).toMatchObject({ direction: "down", change: null });
    expect(trend([0, 0])).toMatchObject({ direction: "flat", change: null });
  });
});

describe("flags", () => {
  const keys = (input: Parameters<typeof flags>[0], thresholds?: Parameters<typeof flags>[1]) =>
    flags(input, thresholds).map((flag) => flag.key);

  it("raises nothing for a subnet with nothing to report", () => {
    expect(
      flags({
        emissionShareChange7d: 0.04,
        netFlowDaily: [120, -5, 30],
        hhiStake: 0.11,
        hhiIncentive: 0.08,
        ageDays: 400,
      }),
    ).toEqual([]);
  });

  it("raises nothing when every figure is missing", () => {
    expect(flags({})).toEqual([]);
    expect(
      flags({ emissionShareChange7d: null, netFlowDaily: [], hhiStake: null, hhiIncentive: null, ageDays: null }),
    ).toEqual([]);
  });

  describe("emission share", () => {
    it("flags a fall of more than 20% in 7 days, with the figure", () => {
      const [flag] = flags({ emissionShareChange7d: -0.241 });
      expect(flag.key).toBe("emission_drop");
      expect(flag.label).toBe("Emission share down 24.1% in 7 days");
      expect(flag.detail).toBe("Its share of TAO emission fell 24.1% over the last 7 days.");
    });

    it("flags a fall of exactly the threshold, and not one just short of it", () => {
      expect(keys({ emissionShareChange7d: -0.2 })).toEqual(["emission_drop"]);
      expect(keys({ emissionShareChange7d: -0.199 })).toEqual([]);
    });

    it("does not flag a rise, however large", () => {
      expect(keys({ emissionShareChange7d: 0.9 })).toEqual([]);
    });

    it("ignores a fall of a share that was already next to nothing", () => {
      // SN13 on Dec 10, 2026: 0.0017% of emission, down from 0.0029%.
      expect(keys({ emissionShareChange7d: -0.416, emissionShare7dAgo: 0.0000172 })).toEqual([]);
      expect(keys({ emissionShareChange7d: -0.416, emissionShare7dAgo: 0.000999 })).toEqual([]);
    });

    it("flags the same fall from a share at or above the floor", () => {
      expect(keys({ emissionShareChange7d: -0.416, emissionShare7dAgo: 0.001 })).toEqual(["emission_drop"]);
      expect(keys({ emissionShareChange7d: -0.733, emissionShare7dAgo: 0.00467 })).toEqual(["emission_drop"]);
    });

    it("does not flag when the earlier share is given as unknown", () => {
      expect(keys({ emissionShareChange7d: -0.5, emissionShare7dAgo: null })).toEqual([]);
    });

    it("takes the floor as a threshold", () => {
      expect(keys({ emissionShareChange7d: -0.5, emissionShare7dAgo: 0.0002 }, { emissionFloor: 0.0001 })).toEqual([
        "emission_drop",
      ]);
      expect(keys({ emissionShareChange7d: -0.5, emissionShare7dAgo: 0.02 }, { emissionFloor: 0.05 })).toEqual([]);
    });
  });

  describe("net flow", () => {
    it("flags three days of outflow in a row", () => {
      const [flag] = flags({ netFlowDaily: [50, -10, -0.5, -300] });
      expect(flag.key).toBe("net_outflow_streak");
      expect(flag.label).toBe("Net outflow 3 days running");
    });

    it("looks only at the most recent days", () => {
      expect(keys({ netFlowDaily: [-10, -10, -10, 4] })).toEqual([]);
    });

    it("does not flag when a recent day is missing, zero or positive", () => {
      expect(keys({ netFlowDaily: [-10, null, -10] })).toEqual([]);
      expect(keys({ netFlowDaily: [-10, 0, -10] })).toEqual([]);
      expect(keys({ netFlowDaily: [-10, 2, -10] })).toEqual([]);
    });

    it("does not flag with fewer days than the streak needs", () => {
      expect(keys({ netFlowDaily: [-10, -10] })).toEqual([]);
    });

    it("takes the streak length as a threshold", () => {
      expect(keys({ netFlowDaily: [-1, -1] }, { outflowDays: 2 })).toEqual(["net_outflow_streak"]);
      expect(flags({ netFlowDaily: [-1] }, { outflowDays: 1 })[0].label).toBe("Net outflow 1 day running");
    });
  });

  describe("concentration", () => {
    it("flags a Herfindahl index above 0.25 for stake and for incentive, separately", () => {
      expect(keys({ hhiStake: 0.31 })).toEqual(["stake_concentration"]);
      expect(keys({ hhiIncentive: 0.996 })).toEqual(["incentive_concentration"]);
      expect(keys({ hhiStake: 0.26, hhiIncentive: 0.26 })).toEqual(["stake_concentration", "incentive_concentration"]);
    });

    it("does not flag an index of exactly 0.25", () => {
      expect(keys({ hhiStake: 0.25, hhiIncentive: 0.25 })).toEqual([]);
    });

    it("states the index and the line it crossed", () => {
      expect(flags({ hhiIncentive: 0.996 })[0].detail).toBe(
        "The Herfindahl index of miner incentive is 0.996. Above 0.25 counts as highly concentrated.",
      );
    });
  });

  describe("age", () => {
    it("flags a subnet registered in the last 30 days", () => {
      const [flag] = flags({ ageDays: 12.7 });
      expect(flag.key).toBe("recently_registered");
      expect(flag.label).toBe("Registered 12 days ago");
    });

    it("words the first day and the first hours correctly", () => {
      expect(flags({ ageDays: 1.2 })[0].label).toBe("Registered 1 day ago");
      expect(flags({ ageDays: 0.3 })[0].label).toBe("Registered in the last day");
    });

    it("does not flag at 30 days, or a date in the future", () => {
      expect(keys({ ageDays: 30 })).toEqual([]);
      expect(keys({ ageDays: -1 })).toEqual([]);
    });
  });

  it("returns flags in a fixed order", () => {
    expect(
      keys({
        ageDays: 3,
        hhiIncentive: 0.5,
        hhiStake: 0.5,
        netFlowDaily: [-1, -1, -1],
        emissionShareChange7d: -0.5,
      }),
    ).toEqual(["emission_drop", "net_outflow_streak", "stake_concentration", "incentive_concentration", "recently_registered"]);
  });

  it("never words a flag as advice", () => {
    const all = flags({
      ageDays: 3,
      hhiIncentive: 0.5,
      hhiStake: 0.5,
      netFlowDaily: [-1, -1, -1],
      emissionShareChange7d: -0.5,
    });
    for (const flag of all) {
      expect(`${flag.label} ${flag.detail}`).not.toMatch(/\b(buy|sell|guaranteed|should|avoid)\b/i);
    }
  });

  it("exposes the default thresholds", () => {
    expect(DEFAULT_FLAG_THRESHOLDS).toEqual({
      emissionDrop: -0.2,
      emissionFloor: 0.001,
      outflowDays: 3,
      hhiHigh: 0.25,
      youngDays: 30,
    });
  });
});
