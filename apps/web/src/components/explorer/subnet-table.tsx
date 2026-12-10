"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useMemo, useRef, useState, useTransition, type MouseEvent } from "react";

import { Delta } from "@/components/delta";
import type { ExplorerRow } from "@/lib/data/explorer";
import { nextSort, sortRows, type SortState } from "@/lib/data/search";
import { DEFAULT_SORT, valueOf, windowRows, type SortKey } from "@/lib/data/table-window";
import { EMPTY, formatAmount, formatCount, formatExact, formatPercent, formatSignedAmount } from "@/lib/format";

import { useExplorer } from "./explorer-context";
import { Sparkline } from "./sparkline";

/**
 * Whether every row has been asked for since the page was loaded. Kept outside the component
 * so that opening a subnet and coming back finds the table as it was left, and the browser
 * can return to the same scroll position.
 */
let allRowsAsked = false;

/** How far below the screen the end of the list may be before the rest of the rows are rendered. */
const REVEAL_MARGIN = "0px 0px 800px 0px";

interface Column {
  key: SortKey;
  /** The header as shown. */
  label: string;
  /** The header in full, for the phone's "Sort by" list and for screen readers. */
  name: string;
  unit?: string;
  numeric: boolean;
  /** Text starts A to Z; numbers start largest first. */
  startsAscending: boolean;
  className: string;
}

const COLUMNS: readonly Column[] = [
  { key: "netuid", label: "SN", name: "Netuid", numeric: false, startsAscending: true, className: "c-netuid" },
  { key: "name", label: "Name", name: "Name", numeric: false, startsAscending: true, className: "c-name" },
  { key: "category", label: "Category", name: "Category", numeric: false, startsAscending: true, className: "c-cat" },
  { key: "emissionShare", label: "Emission share", name: "Emission share", numeric: true, startsAscending: false, className: "c-share" },
  { key: "emissionShareChange7d", label: "7d change", name: "7-day change", numeric: true, startsAscending: false, className: "c-delta" },
  { key: "netFlowTao24h", label: "Net flow 24h", name: "Net flow, 24 hours", unit: "TAO", numeric: true, startsAscending: false, className: "c-flow" },
  { key: "marketCapTao", label: "Alpha mcap", name: "Alpha market cap", unit: "TAO", numeric: true, startsAscending: false, className: "c-mcap" },
  { key: "validators", label: "Validators", name: "Validators", numeric: true, startsAscending: false, className: "c-validators" },
];

/** A filter is "all", "flagged", or a category name. */
type Filter = string;
const ALL: Filter = "all";
const FLAGGED: Filter = "flagged";

function byFilter(rows: readonly ExplorerRow[], filter: Filter): ExplorerRow[] {
  if (filter === ALL) return [...rows];
  if (filter === FLAGGED) return rows.filter((row) => row.flags.length > 0);
  return rows.filter((row) => row.category === filter);
}

/**
 * The explorer table: every subnet, sortable by any column, filtered by the
 * hero search and by category.
 *
 * Column headers are buttons, so sorting works from the keyboard, and the
 * sorted column says so through `aria-sort`. On a phone the header is hidden
 * and a "Sort by" list takes its place.
 *
 * Search, filters and sorting always work over every subnet, but the table
 * renders only the first rows of the answer until the visitor scrolls near
 * the end of them or asks for the rest. Laying out and wiring up all of them
 * before anyone has scrolled was most of the page's start-up work.
 */
export function SubnetTable() {
  const router = useRouter();
  const { rows, query, setQuery, result } = useExplorer();
  const [sort, setSort] = useState<SortState<SortKey>>(DEFAULT_SORT);
  const [filter, setFilter] = useState<Filter>(ALL);
  const [showAll, setShowAll] = useState(() => allRowsAsked);
  const body = useRef<HTMLTableSectionElement>(null);
  const more = useRef<HTMLDivElement>(null);
  /** The row to move focus to once the rest are rendered: the first new one, when "Show all" had focus. */
  const focusRow = useRef<number | null>(null);
  // A subnet page that is not cached yet takes a second or two to build. The row that was
  // clicked says so at once, so the click never looks ignored.
  const [opening, setOpening] = useState<number | null>(null);
  const [navigating, startNavigation] = useTransition();

  /** Categories in use, most subnets first. Counted over all rows, so the pills do not jump while typing. */
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      if (row.category) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [rows]);
  const flaggedCount = useMemo(() => rows.filter((row) => row.flags.length > 0).length, [rows]);

  const visible = useMemo(
    () => sortRows(byFilter(result.matches, filter), sort, valueOf),
    [result.matches, filter, sort],
  );
  const { shown, held } = useMemo(() => windowRows(visible, showAll), [visible, showAll]);
  const hasMore = held > 0;

  // The rest of the rows arrive before the visitor reaches the end of the first ones.
  useEffect(() => {
    const end = more.current;
    if (!end) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        allRowsAsked = true;
        // Tabbing past the last row lands on "Show all", which scrolls it into range and brings us here.
        if (end.contains(document.activeElement)) focusRow.current = body.current?.rows.length ?? null;
        startTransition(() => setShowAll(true));
      },
      { rootMargin: REVEAL_MARGIN },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [hasMore]);

  // "Show all" leaves the page once the rows are in. If it had focus, focus goes to the first row
  // it revealed, not back to the top of the page.
  useEffect(() => {
    if (!showAll || focusRow.current === null) return;
    const row = body.current?.rows[focusRow.current];
    focusRow.current = null;
    row?.querySelector("a")?.focus();
  }, [showAll]);

  function showAllRows() {
    allRowsAsked = true;
    focusRow.current = body.current?.rows.length ?? null;
    setShowAll(true);
  }

  function open(netuid: number) {
    setOpening(netuid);
    startNavigation(() => router.push(`/subnet/${netuid}`));
  }

  function openRow(event: MouseEvent<HTMLTableRowElement>, netuid: number) {
    // The name is a real link. This only widens its target to the whole row for a mouse,
    // and stays out of the way of a click on the link itself or a text selection.
    if ((event.target as HTMLElement).closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    open(netuid);
  }

  function openLink(event: MouseEvent<HTMLAnchorElement>, netuid: number) {
    // A plain click goes through `open`, so the row can show that it is opening.
    // Anything else (new tab, new window, download) is left to the browser.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(netuid);
  }

  function reset() {
    setQuery("");
    setFilter(ALL);
  }

  const filtered = query.trim() !== "" || filter !== ALL;

  return (
    <>
      <div className="toolbar">
        <ul className="filters" aria-label="Filter subnets">
          <li>
            <button type="button" className="filter" aria-pressed={filter === ALL} onClick={() => setFilter(ALL)}>
              All <span className="n">{rows.length}</span>
            </button>
          </li>
          {categories.map(([category, count]) => (
            <li key={category}>
              <button
                type="button"
                className="filter"
                aria-pressed={filter === category}
                onClick={() => setFilter(filter === category ? ALL : category)}
              >
                {category} <span className="n">{count}</span>
              </button>
            </li>
          ))}
          {flaggedCount > 0 && (
            <li>
              <button
                type="button"
                className="filter"
                aria-pressed={filter === FLAGGED}
                onClick={() => setFilter(filter === FLAGGED ? ALL : FLAGGED)}
              >
                Flagged <span className="n">{flaggedCount}</span>
              </button>
            </li>
          )}
        </ul>

        <div className="sort-select">
          <label htmlFor="subnet-sort">Sort by</label>
          <select
            id="subnet-sort"
            value={`${sort.key}:${sort.direction}`}
            onChange={(event) => {
              const [key, direction] = event.target.value.split(":");
              setSort({ key: key as SortKey, direction: direction === "asc" ? "asc" : "desc" });
            }}
          >
            {COLUMNS.map((column) => (
              <optgroup key={column.key} label={column.name}>
                <option value={`${column.key}:desc`}>
                  {column.name}, {column.numeric || column.key === "netuid" ? "high to low" : "Z to A"}
                </option>
                <option value={`${column.key}:asc`}>
                  {column.name}, {column.numeric || column.key === "netuid" ? "low to high" : "A to Z"}
                </option>
              </optgroup>
            ))}
          </select>
        </div>

        <p className="count m-0" aria-live="polite">
          {filtered ? `${visible.length} of ${rows.length} subnets` : `${rows.length} subnets`}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="card empty">
          <h3>No subnet matches.</h3>
          <p>
            Search takes a netuid, such as 64 or SN64, or part of a name. A category filter narrows the list
            further.
          </p>
          <button type="button" className="btn btn-ghost btn-small" onClick={reset}>
            Show all subnets
          </button>
        </div>
      ) : (
        <div className="table-wrap flush">
          <table className="subnets">
            <caption className="sr-only">
              Bittensor subnets with their latest figures. Column headers are buttons that sort the table.
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((column) => {
                  const active = sort.key === column.key;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      className={column.numeric ? `num ${column.className}` : column.className}
                      aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}
                    >
                      <button
                        type="button"
                        className="sort"
                        title={`Sort by ${column.name.toLowerCase()}`}
                        onClick={() => setSort(nextSort(sort, column.key, column.startsAscending))}
                      >
                        <span>
                          {column.label}
                          {column.unit && <span className="unit">{column.unit}</span>}
                        </span>
                        <ChevronDown size={13} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody ref={body}>
              {shown.map((row) => (
                <tr
                  key={row.netuid}
                  onClick={(event) => openRow(event, row.netuid)}
                  aria-busy={navigating && opening === row.netuid ? true : undefined}
                >
                  <td className="c-netuid">
                    <span className="sr-only">Subnet </span>
                    {row.netuid}
                  </td>
                  <th scope="row" className="c-name">
                    {/* A plain anchor, not next/link: `openLink` already does the client-side navigation,
                        and 137 Link components would each prefetch and add to the work of hydrating. */}
                    <a href={`/subnet/${row.netuid}`} onClick={(event) => openLink(event, row.netuid)}>
                      {row.name ?? `Subnet ${row.netuid}`}
                    </a>
                    {/* The subnet's symbol is on its own page, not here. Each is a letter from a different
                        alphabet (Hebrew, Georgian, Armenian and more), and a first-time visitor's browser
                        had to find a fallback font for every one before it could lay the rows out. */}
                    {row.flags.length > 0 && (
                      <span className="flag-dot" title={row.flags.map((flag) => flag.label).join(". ")}>
                        <span className="sr-only">Flagged: {row.flags.map((flag) => flag.label).join(". ")}</span>
                      </span>
                    )}
                  </th>
                  <td className="c-cat">{row.category ?? EMPTY}</td>
                  <td className="num c-share">{formatPercent(row.emissionShare)}</td>
                  <td className="num c-delta">
                    <span className="trend-cell">
                      <Sparkline values={row.spark} />
                      <Delta value={row.emissionShareChange7d} period="over 7 days" />
                    </span>
                  </td>
                  <td
                    className="num c-flow"
                    data-label="Net flow 24h"
                    title={row.netFlowTao24h === null ? undefined : `${formatExact(row.netFlowTao24h, 2)} TAO`}
                  >
                    {formatSignedAmount(row.netFlowTao24h)}
                  </td>
                  <td
                    className="num c-mcap"
                    data-label="Mcap"
                    title={row.marketCapTao === null ? undefined : `${formatExact(row.marketCapTao, 2)} TAO`}
                  >
                    {formatAmount(row.marketCapTao)}
                  </td>
                  <td className="num c-validators">{formatCount(row.validators)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {hasMore && (
            <div className="more" ref={more}>
              <p className="m-0">
                Showing {shown.length} of {visible.length}
              </p>
              <button type="button" className="btn btn-ghost btn-small js-only" onClick={showAllRows}>
                Show all {visible.length} subnets
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
