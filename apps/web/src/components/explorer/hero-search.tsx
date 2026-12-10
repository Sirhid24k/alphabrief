"use client";

import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";

import { iconProps } from "@/components/icon";
import { searchSubnets } from "@/lib/data/search";

import { useExplorer } from "./explorer-context";

function subnetLabel(row: { netuid: number; name: string | null }): string {
  return row.name ? `SN${row.netuid} ${row.name}` : `SN${row.netuid}`;
}

/**
 * The search field in the hero. Typing filters the table below; Enter opens
 * the best match. The line under the field always says what Enter will do, so
 * nothing happens by surprise.
 */
export function HeroSearch() {
  const router = useRouter();
  const { rows, query, setQuery } = useExplorer();
  // Computed from what is typed right now, not the deferred value the table uses,
  // so Enter always acts on the text in the field.
  const { matches, best } = searchSubnets(rows, query);
  const typed = query.trim() !== "";
  // A subnet page that is not cached yet takes a moment to build; the button says it is on its way.
  const [opening, startOpening] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (best) startOpening(() => router.push(`/subnet/${best.netuid}`));
    else if (!typed) document.getElementById("subnets")?.scrollIntoView({ block: "start" });
  }

  let hint: string;
  if (rows.length === 0) hint = "Search opens once subnet data has loaded.";
  else if (!typed) hint = `${rows.length} subnets. Type a netuid or a name.`;
  else if (!best) hint = "No subnet matches. Try a netuid such as 64, or part of a name.";
  else hint = `${matches.length} ${matches.length === 1 ? "match" : "matches"}. Enter opens ${subnetLabel(best)}.`;

  return (
    <>
      <form role="search" className="search-form" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="subnet-search">
          Search subnets by netuid or name
        </label>
        <div className="search">
          <Search {...iconProps} />
          <input
            id="subnet-search"
            type="search"
            name="q"
            placeholder="Netuid or name: 64, Chutes"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            aria-describedby="subnet-search-hint"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button className="btn" type="submit" aria-busy={opening || undefined}>
          {opening ? "Opening" : "Find subnet"}
          <ArrowRight {...iconProps} className="ic" />
        </button>
      </form>
      <p id="subnet-search-hint" className="hint" aria-live="polite">
        {hint}
      </p>
    </>
  );
}
