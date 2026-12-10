import { describe, expect, it } from "vitest";

import type { ExplorerRow } from "./explorer";
import { DEFAULT_SORT, FIRST_ROWS, openingOrder, valueOf, windowRows } from "./table-window";

function row(netuid: number, emissionShare: number | null, name: string | null = `Subnet ${netuid}`): ExplorerRow {
  return {
    netuid,
    name,
    symbol: null,
    category: null,
    emissionShare,
    emissionShareChange7d: null,
    netFlowTao24h: null,
    marketCapTao: null,
    alphaPriceTao: null,
    validators: null,
    miners: null,
    spark: [],
    flags: [],
    ageDays: null,
  };
}

const numbered = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

describe("openingOrder", () => {
  it("puts the largest emission share first", () => {
    const rows = [row(1, 0.01), row(64, 0.09), row(51, 0.12)];
    expect(openingOrder(rows).map((r) => r.netuid)).toEqual([51, 64, 1]);
  });

  it("puts rows with no emission share last, and keeps netuid order within a tie", () => {
    const rows = [row(9, null), row(7, 0.02), row(3, null), row(5, 0.02)];
    expect(openingOrder(rows).map((r) => r.netuid)).toEqual([5, 7, 3, 9]);
  });

  it("does not reorder the rows it was given", () => {
    const rows = [row(1, 0.01), row(2, 0.5)];
    openingOrder(rows);
    expect(rows.map((r) => r.netuid)).toEqual([1, 2]);
  });

  it("sorts by the column the table says it opens on", () => {
    expect(DEFAULT_SORT).toEqual({ key: "emissionShare", direction: "desc" });
    expect(valueOf(row(64, 0.09), DEFAULT_SORT.key)).toBe(0.09);
  });
});

describe("windowRows", () => {
  it("renders the first rows and counts the rest", () => {
    const { shown, held } = windowRows(numbered(137), false);
    expect(shown).toHaveLength(FIRST_ROWS);
    expect(shown[0]).toBe(1);
    expect(shown.at(-1)).toBe(FIRST_ROWS);
    expect(held).toBe(137 - FIRST_ROWS);
  });

  it("renders everything once all rows are asked for", () => {
    const { shown, held } = windowRows(numbered(137), true);
    expect(shown).toHaveLength(137);
    expect(held).toBe(0);
  });

  it("holds nothing back when the list already fits", () => {
    expect(windowRows(numbered(FIRST_ROWS), false)).toEqual({ shown: numbered(FIRST_ROWS), held: 0 });
    expect(windowRows(numbered(4), false)).toEqual({ shown: [1, 2, 3, 4], held: 0 });
    expect(windowRows([], false)).toEqual({ shown: [], held: 0 });
  });

  it("takes another first-row count", () => {
    expect(windowRows(numbered(10), false, 3)).toEqual({ shown: [1, 2, 3], held: 7 });
  });

  it("returns a copy, so the caller's list is never handed back", () => {
    const rows = numbered(5);
    expect(windowRows(rows, false).shown).not.toBe(rows);
    expect(windowRows(rows, true).shown).not.toBe(rows);
  });
});
