import { describe, expect, it } from "vitest";

import { countFormatter, countProgress, countText, parseCount } from "./count-up";

describe("parseCount", () => {
  it("reads a whole number", () => {
    expect(parseCount("137")).toEqual({ prefix: "", target: 137, decimals: 0, suffix: "" });
  });

  it("keeps the suffix and the decimal places", () => {
    expect(parseCount("51.4%")).toEqual({ prefix: "", target: 51.4, decimals: 1, suffix: "%" });
    expect(parseCount("0.50 TAO")).toEqual({ prefix: "", target: 0.5, decimals: 2, suffix: " TAO" });
  });

  it("reads through thousands separators", () => {
    expect(parseCount("1,204")).toEqual({ prefix: "", target: 1204, decimals: 0, suffix: "" });
  });

  it("keeps a prefix", () => {
    expect(parseCount("$1,500.25")).toEqual({ prefix: "$", target: 1500.25, decimals: 2, suffix: "" });
    expect(parseCount("−12%")).toEqual({ prefix: "−", target: 12, decimals: 0, suffix: "%" });
  });

  it("returns null when there is no number to count", () => {
    expect(parseCount("–")).toBeNull();
    expect(parseCount("")).toBeNull();
    expect(parseCount("n/a")).toBeNull();
  });
});

describe("countProgress", () => {
  it("starts at nothing and ends on the whole number", () => {
    expect(countProgress(0)).toBe(0);
    expect(countProgress(1)).toBe(1);
  });

  it("eases out: most of the number arrives early", () => {
    expect(countProgress(0.5)).toBeCloseTo(0.9375, 6);
    expect(countProgress(0.25)).toBeGreaterThan(0.6);
  });

  it("never runs backwards or past the end", () => {
    expect(countProgress(-1)).toBe(0);
    expect(countProgress(2)).toBe(1);
    let last = 0;
    for (let step = 0; step <= 20; step += 1) {
      const now = countProgress(step / 20);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
  });
});

describe("countText", () => {
  it("writes the figure with its own decimals, separators, prefix and suffix", () => {
    const percent = parseCount("51.4%");
    const large = parseCount("$1,204");
    if (!percent || !large) throw new Error("fixture did not parse");

    expect(countText(percent, 0, countFormatter(percent.decimals))).toBe("0.0%");
    expect(countText(percent, 1, countFormatter(percent.decimals))).toBe("51.4%");
    expect(countText(large, 1, countFormatter(large.decimals))).toBe("$1,204");
    expect(countText(large, 0.5, countFormatter(large.decimals))).toBe("$1,129");
  });

  it("ends on the text it was given, for the figures the explorer shows", () => {
    for (const value of ["137", "51.4%", "87", "16", "1,204", "0.25"]) {
      const count = parseCount(value);
      if (!count) throw new Error(`${value} did not parse`);
      expect(countText(count, 1, countFormatter(count.decimals))).toBe(value);
    }
  });
});
