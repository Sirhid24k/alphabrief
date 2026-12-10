import { describe, expect, it } from "vitest";

import { axisScale, niceStep } from "./chart-scale";

describe("niceStep", () => {
  it.each([
    [0.00877, 0.01],
    [0.012, 0.02],
    [0.021, 0.025],
    [0.03, 0.05],
    [0.7, 1],
    [1, 1],
    [3, 5],
    [6, 10],
    [180, 200],
    [2500, 2500],
  ])("rounds %f up to %f", (rough, expected) => {
    expect(niceStep(rough)).toBeCloseTo(expected, 12);
  });

  it("falls back to 1 for a step that is zero, negative or not a number", () => {
    expect(niceStep(0)).toBe(1);
    expect(niceStep(-3)).toBe(1);
    expect(niceStep(Number.NaN)).toBe(1);
  });
});

describe("axisScale", () => {
  it("puts round ticks around SN64's 30 days of emission share", () => {
    // 9.51% falling to 6.88%, as charted on Dec 10, 2026.
    expect(axisScale([0.0951, 0.0859, 0.075, 0.0688])).toEqual({
      domain: [0.06, 0.1],
      ticks: [0.06, 0.07, 0.08, 0.09, 0.1],
    });
  });

  it("makes the lowest and highest ticks the ends of the axis, and covers every value", () => {
    const values = [187_073, 188_658, 191_240, 186_900];
    const { domain, ticks } = axisScale(values);
    expect(domain).toEqual([ticks[0], ticks[ticks.length - 1]]);
    expect(domain[0]).toBeLessThanOrEqual(Math.min(...values));
    expect(domain[1]).toBeGreaterThanOrEqual(Math.max(...values));
  });

  it("spaces ticks evenly, without float noise", () => {
    const { ticks } = axisScale([0.0573, 0.0581, 0.0584]);
    const steps = ticks.slice(1).map((tick, index) => Number((tick - ticks[index]).toPrecision(10)));
    expect(new Set(steps).size).toBe(1);
    for (const tick of ticks) expect(String(tick).length).toBeLessThan(8);
  });

  it("keeps a nearly flat series from filling the plot", () => {
    // The data spans 0.2% of its level; the axis spans at least 10% of it.
    const { domain } = axisScale([100, 100.2, 100.1]);
    expect(domain[1] - domain[0]).toBeGreaterThanOrEqual(10);
    expect(domain[0]).toBeLessThanOrEqual(95.2);
    expect(domain[1]).toBeGreaterThanOrEqual(105);
  });

  it("takes the minimum span as an option", () => {
    const tight = axisScale([100, 100.2, 100.1], { minSpanRatio: 0.001 });
    expect(tight.domain[1] - tight.domain[0]).toBeLessThan(1);
  });

  it("does not dip below zero for a measure that is never negative", () => {
    expect(axisScale([0, 0.0001, 0.0331]).domain[0]).toBe(0);
    expect(axisScale([0.001, 0.0011]).domain[0]).toBeGreaterThanOrEqual(0);
  });

  it("goes below zero when the data does", () => {
    const { domain, ticks } = axisScale([-1518, 240, -300]);
    expect(domain[0]).toBeLessThanOrEqual(-1518);
    expect(domain[1]).toBeGreaterThanOrEqual(240);
    expect(ticks).toContain(0);
  });

  it("gives a single value an axis around it", () => {
    const { domain, ticks } = axisScale([0.05]);
    expect(domain[0]).toBeLessThan(0.05);
    expect(domain[1]).toBeGreaterThan(0.05);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
  });

  it("gives all zeros a usable axis", () => {
    expect(axisScale([0, 0, 0])).toEqual({ domain: [0, 0.6], ticks: [0, 0.2, 0.4, 0.6] });
  });

  it("gives no values, or only unusable ones, a default axis", () => {
    expect(axisScale([])).toEqual({ domain: [0, 1], ticks: [0, 1] });
    expect(axisScale([Number.NaN, Number.POSITIVE_INFINITY])).toEqual({ domain: [0, 1], ticks: [0, 1] });
  });

  it("aims for about the number of ticks asked for", () => {
    expect(axisScale([0, 100], { count: 3 }).ticks).toEqual([0, 50, 100]);
    expect(axisScale([0, 100], { count: 6 }).ticks).toEqual([0, 20, 40, 60, 80, 100]);
  });
});
