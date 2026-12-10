"use client";

import { createContext, useContext, useDeferredValue, useMemo, useState, type ReactNode } from "react";

import type { ExplorerRow } from "@/lib/data/explorer";
import { searchSubnets, type SearchResult } from "@/lib/data/search";

interface ExplorerState {
  rows: readonly ExplorerRow[];
  /** What is typed in the search field. */
  query: string;
  setQuery: (query: string) => void;
  /** The rows that match the query, and the one Enter opens. */
  result: SearchResult<ExplorerRow>;
}

const ExplorerContext = createContext<ExplorerState | null>(null);

/**
 * Shares the search between the field in the hero and the table below it.
 * All rows are already on the page, so searching never touches the network.
 */
export function ExplorerProvider({ rows, children }: { rows: readonly ExplorerRow[]; children: ReactNode }) {
  const [query, setQuery] = useState("");
  // The field updates at once; the table follows when the browser has a moment.
  const deferredQuery = useDeferredValue(query);
  const result = useMemo(() => searchSubnets(rows, deferredQuery), [rows, deferredQuery]);
  const state = useMemo(() => ({ rows, query, setQuery, result }), [rows, query, result]);

  return <ExplorerContext.Provider value={state}>{children}</ExplorerContext.Provider>;
}

export function useExplorer(): ExplorerState {
  const state = useContext(ExplorerContext);
  if (!state) throw new Error("useExplorer must be used inside <ExplorerProvider>");
  return state;
}
