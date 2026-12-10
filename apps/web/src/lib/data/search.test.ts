import { describe, expect, it } from "vitest";

import { nextSort, normalize, parseNetuidQuery, searchSubnets, sortRows, type SortState } from "./search";

interface Row {
  netuid: number;
  name: string | null;
  category?: string | null;
  share?: number | null;
}

const ROWS: Row[] = [
  { netuid: 6, name: "Numinous", category: "Forecasting" },
  { netuid: 13, name: "Data Universe", category: "Data" },
  { netuid: 22, name: "Desearch", category: "Data" },
  { netuid: 29, name: "hoτfloaτ", category: "Inference" },
  { netuid: 48, name: "Quantum Compute", category: "Science" },
  { netuid: 64, name: "Chutes", category: "Compute" },
  { netuid: 65, name: "True Performance Network", category: "Training" },
  { netuid: 75, name: "Hippius", category: "Compute" },
  { netuid: 136, name: null, category: null },
];

const netuids = (rows: Row[]) => rows.map((row) => row.netuid);

describe("normalize", () => {
  it("lowers case, trims and collapses spaces", () => {
    expect(normalize("  Data   Universe ")).toBe("data universe");
  });

  it("folds accents and the look-alike letters owners use in names", () => {
    expect(normalize("hoτfloaτ")).toBe("hotfloat");
    expect(normalize("Café")).toBe("cafe");
    expect(normalize("404—GEN")).toBe("404-gen");
  });
});

describe("parseNetuidQuery", () => {
  it.each([
    ["64", 64],
    ["SN64", 64],
    ["sn 64", 64],
    ["#64", 64],
    ["subnet 64", 64],
    ["netuid 0", 0],
    [" 136 ", 136],
  ])("reads %j as %i", (query, expected) => {
    expect(parseNetuidQuery(query)).toBe(expected);
  });

  it.each(["chutes", "64 chutes", "sn", "", "6.4", "-1", "1234567"])("does not read %j as a netuid", (query) => {
    expect(parseNetuidQuery(query)).toBeNull();
  });
});

describe("searchSubnets", () => {
  it("matches everything, with no best answer, for an empty query", () => {
    const result = searchSubnets(ROWS, "   ");
    expect(result.matches).toHaveLength(ROWS.length);
    expect(result.best).toBeNull();
  });

  it("finds a subnet by its netuid, in any of the usual spellings", () => {
    for (const query of ["64", "SN64", "sn 64", "#64"]) {
      expect(searchSubnets(ROWS, query).best?.netuid).toBe(64);
    }
  });

  it("also lists netuids that start with the digits typed", () => {
    const result = searchSubnets(ROWS, "6");
    expect(netuids(result.matches)).toEqual([6, 64, 65]);
    expect(result.best?.netuid).toBe(6);
  });

  it("finds a subnet by part of its name, without regard to case", () => {
    expect(netuids(searchSubnets(ROWS, "CHU").matches)).toEqual([64]);
    expect(netuids(searchSubnets(ROWS, "universe").matches)).toEqual([13]);
    expect(netuids(searchSubnets(ROWS, "ear").matches)).toEqual([22]);
  });

  it("finds a name written with look-alike letters", () => {
    expect(searchSubnets(ROWS, "hotfloat").best?.netuid).toBe(29);
  });

  it("prefers a name that starts with the query over one that contains it", () => {
    const rows: Row[] = [
      { netuid: 3, name: "Metadata" },
      { netuid: 9, name: "Big Data Co" },
      { netuid: 13, name: "Data Universe" },
    ];
    const result = searchSubnets(rows, "data");
    expect(netuids(result.matches)).toEqual([3, 9, 13]);
    expect(result.best?.netuid).toBe(13);
  });

  it("matches a category typed in full, after any name matches", () => {
    const result = searchSubnets(ROWS, "compute");
    expect(netuids(result.matches)).toEqual([48, 64, 75]);
    expect(result.best?.netuid).toBe(48);
  });

  it("breaks a tie by the lower netuid, whatever order the rows are in", () => {
    const rows: Row[] = [
      { netuid: 75, name: "Alpha Two" },
      { netuid: 12, name: "Alpha One" },
    ];
    expect(searchSubnets(rows, "alpha").best?.netuid).toBe(12);
  });

  it("keeps the order the rows were given in", () => {
    const reversed = [...ROWS].reverse();
    expect(netuids(searchSubnets(reversed, "6").matches)).toEqual([65, 64, 6]);
  });

  it("returns nothing for a query that matches nothing, and never matches a nameless subnet by name", () => {
    expect(searchSubnets(ROWS, "zzz")).toEqual({ matches: [], best: null });
    expect(netuids(searchSubnets(ROWS, "null").matches)).toEqual([]);
    expect(searchSubnets(ROWS, "136").best?.netuid).toBe(136);
  });
});

describe("sortRows", () => {
  const rows: Row[] = [
    { netuid: 1, name: "Apex", share: 0.02 },
    { netuid: 2, name: null, share: null },
    { netuid: 3, name: "chutes", share: 0.07 },
    { netuid: 4, name: "Beam", share: 0.02 },
    { netuid: 5, name: "SN10", share: 0 },
    { netuid: 6, name: "SN9", share: null },
  ];
  const valueOf = (row: Row, key: "netuid" | "name" | "share") => row[key] ?? null;
  const sorted = (sort: SortState<"netuid" | "name" | "share">) => netuids(sortRows(rows, sort, valueOf));

  it("sorts numbers both ways, with missing values last either way", () => {
    expect(sorted({ key: "share", direction: "desc" })).toEqual([3, 1, 4, 5, 2, 6]);
    expect(sorted({ key: "share", direction: "asc" })).toEqual([5, 1, 4, 3, 2, 6]);
  });

  it("keeps ties in netuid order in both directions", () => {
    expect(sorted({ key: "share", direction: "desc" }).slice(1, 3)).toEqual([1, 4]);
    expect(sorted({ key: "share", direction: "asc" }).slice(1, 3)).toEqual([1, 4]);
  });

  it("sorts text without regard to case, and numbers inside text by value", () => {
    expect(sorted({ key: "name", direction: "asc" })).toEqual([1, 4, 3, 6, 5, 2]);
    expect(sorted({ key: "name", direction: "desc" })).toEqual([5, 6, 3, 4, 1, 2]);
  });

  it("does not change the array it was given", () => {
    const before = netuids(rows);
    sortRows(rows, { key: "share", direction: "desc" }, valueOf);
    expect(netuids(rows)).toEqual(before);
  });
});

describe("nextSort", () => {
  it("flips the direction of the column already sorted", () => {
    expect(nextSort({ key: "share", direction: "desc" }, "share", false)).toEqual({ key: "share", direction: "asc" });
    expect(nextSort({ key: "share", direction: "asc" }, "share", false)).toEqual({ key: "share", direction: "desc" });
  });

  it("starts a new column where its values are most useful", () => {
    expect(nextSort({ key: "share", direction: "asc" }, "name", true)).toEqual({ key: "name", direction: "asc" });
    expect(nextSort({ key: "name", direction: "asc" }, "share", false)).toEqual({ key: "share", direction: "desc" });
  });
});
