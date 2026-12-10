/**
 * Search and sort for the explorer table. Both run in the browser over the
 * rows the page already has, so typing never waits on the network.
 *
 * Pure: no DOM and no clock.
 */

export interface Searchable {
  netuid: number;
  name: string | null;
  symbol?: string | null;
  category?: string | null;
}

/**
 * Lower case, accents removed, and the look-alike letters subnet owners use in
 * names folded to plain ones ("hoτfloaτ" is found by typing "hotfloat").
 */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/τ/g, "t")
    .replace(/α/g, "a")
    .replace(/[—–]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** The netuid a query names outright: "64", "SN64", "sn 64", "#64", "subnet 64". Else null. */
export function parseNetuidQuery(query: string): number | null {
  const match = /^(?:sn|subnet|netuid|#)?\s*(\d{1,5})$/.exec(normalize(query));
  return match ? Number(match[1]) : null;
}

/** How well a row answers the query: lower is better, null is no match. */
function rank(row: Searchable, query: string, netuid: number | null): number | null {
  if (netuid !== null && row.netuid === netuid) return 0;
  const name = normalize(row.name ?? "");
  if (name && name === query) return 1;
  if (name.startsWith(query)) return 2;
  if (name.split(/[^a-z0-9]+/).some((word) => word.startsWith(query))) return 3;
  if (name.includes(query)) return 4;
  if (netuid !== null && String(row.netuid).startsWith(String(netuid))) return 5;
  if (normalize(row.category ?? "") === query) return 6;
  return null;
}

export interface SearchResult<T> {
  /** The rows that match, in the order they were given. */
  matches: T[];
  /** The single best answer: what pressing Enter opens. Null when nothing matches or the query is empty. */
  best: T | null;
}

/**
 * Filters rows by netuid or name. An empty query matches everything and has
 * no best answer.
 */
export function searchSubnets<T extends Searchable>(rows: readonly T[], rawQuery: string): SearchResult<T> {
  const query = normalize(rawQuery);
  if (!query) return { matches: [...rows], best: null };

  const netuid = parseNetuidQuery(rawQuery);
  const matches: T[] = [];
  let best: T | null = null;
  let bestRank = Number.POSITIVE_INFINITY;

  for (const row of rows) {
    const score = rank(row, query, netuid);
    if (score === null) continue;
    matches.push(row);
    // Ties go to the lower netuid, whatever order the table is sorted in.
    if (score < bestRank || (score === bestRank && best !== null && row.netuid < best.netuid)) {
      best = row;
      bestRank = score;
    }
  }
  return { matches, best };
}

export type SortDirection = "asc" | "desc";

export interface SortState<K extends string> {
  key: K;
  direction: SortDirection;
}

/**
 * Sorts by one column. Rows with no value in that column go last in both
 * directions, and ties keep netuid order, so the table never shuffles.
 */
export function sortRows<T extends { netuid: number }, K extends string>(
  rows: readonly T[],
  sort: SortState<K>,
  valueOf: (row: T, key: K) => string | number | null,
): T[] {
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = valueOf(a, sort.key);
    const right = valueOf(b, sort.key);
    if (left === null || right === null) {
      if (left === null && right === null) return a.netuid - b.netuid;
      return left === null ? 1 : -1;
    }
    const order =
      typeof left === "string" || typeof right === "string"
        ? String(left).localeCompare(String(right), "en", { sensitivity: "base", numeric: true })
        : left - right;
    return order === 0 ? a.netuid - b.netuid : order * factor;
  });
}

/**
 * The sort after a click on a column header: the same column flips direction;
 * a new column starts where its values are most useful (text A to Z, numbers
 * largest first).
 */
export function nextSort<K extends string>(current: SortState<K>, key: K, startsAscending: boolean): SortState<K> {
  if (current.key === key) return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  return { key, direction: startsAscending ? "asc" : "desc" };
}
