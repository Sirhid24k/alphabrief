/**
 * How the explorer table opens: which column it is sorted by, and how many
 * rows it renders before it is asked for the rest.
 *
 * The page (on the server) and the table (in the browser) both read this, so
 * they agree on which rows are the first ones. Pure: no DOM and no clock.
 */

import type { ExplorerRow } from "./explorer";
import { sortRows, type SortState } from "./search";

/** The columns the table can be sorted by. */
export type SortKey =
  | "netuid"
  | "name"
  | "category"
  | "emissionShare"
  | "emissionShareChange7d"
  | "netFlowTao24h"
  | "marketCapTao"
  | "validators";

/** The table opens with the largest emission share first. */
export const DEFAULT_SORT: SortState<SortKey> = { key: "emissionShare", direction: "desc" };

/**
 * Rows rendered before the visitor asks for more. A screen shows about eight,
 * so 30 covers several screens of scrolling; rendering all of them up front
 * kept the browser busy for most of a second on a mid-range phone.
 */
export const FIRST_ROWS = 30;

export function valueOf(row: ExplorerRow, key: SortKey): string | number | null {
  return row[key];
}

/** Rows in the order the table opens in. */
export function openingOrder(rows: readonly ExplorerRow[]): ExplorerRow[] {
  return sortRows(rows, DEFAULT_SORT, valueOf);
}

export interface RowWindow<T> {
  /** The rows to render now. */
  shown: T[];
  /** How many more there are. */
  held: number;
}

/** The first rows of a list, or all of it once every row has been asked for. */
export function windowRows<T>(rows: readonly T[], showAll: boolean, first: number = FIRST_ROWS): RowWindow<T> {
  if (showAll || rows.length <= first) return { shown: [...rows], held: 0 };
  return { shown: rows.slice(0, first), held: rows.length - first };
}
