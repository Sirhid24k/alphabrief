"use client";

import type { CSSProperties, ElementType } from "react";

import { cn } from "@/lib/utils";

import { useReveal } from "./use-reveal";

interface HeadlineProps {
  as?: "h1" | "h2";
  /** The first sentence: a fact, in ink. */
  lead: string;
  /** The second sentence: the turn, muted, on its own line. */
  turn?: string;
  className?: string;
}

/**
 * The design system's two-tone headline. Each word sits in a mask and rises
 * into place, 55ms apart, the first time the headline scrolls into view.
 *
 * An h1 is always at the top of its page, so it plays the same entrance from
 * CSS alone (`data-eager`, see app.css): the page's main headline never waits
 * for JavaScript to arrive, which matters on a slow connection.
 */
export function Headline({ as = "h2", lead, turn, className }: HeadlineProps) {
  const [ref, shown] = useReveal<HTMLHeadingElement>();
  const Tag = as as ElementType;
  const leadWords = lead.split(/\s+/).filter(Boolean);
  const turnWords = turn ? turn.split(/\s+/).filter(Boolean) : [];

  return (
    <Tag ref={ref} className={cn("split", shown && "in", className)} data-eager={as === "h1" ? "" : undefined}>
      <Words words={leadWords} offset={0} />
      {turnWords.length > 0 && (
        <>
          {" "}
          <em>
            <Words words={turnWords} offset={leadWords.length} />
          </em>
        </>
      )}
    </Tag>
  );
}

function Words({ words, offset }: { words: string[]; offset: number }) {
  return words.map((word, index) => (
    <span key={`${index}-${word}`}>
      {index > 0 && " "}
      <span className="w">
        <span style={{ "--i": offset + index } as CSSProperties}>{word}</span>
      </span>
    </span>
  ));
}
