"use client";

import { useEffect } from "react";

import { countFormatter, countText, parseCount } from "@/lib/count-up";

import { useReveal } from "./use-reveal";

const DURATION_MS = 1400;

/**
 * The design system's counter: the number runs up to its value over 1.4s
 * (ease-out quart) the first time it scrolls into view. Prefix, suffix,
 * separators and decimals are kept, so "48.2%" and "1,204" both work.
 *
 * The server renders the final text, so the figure reads without JavaScript,
 * and under reduced motion it is never animated.
 */
export function CountUp({ value }: { value: string }) {
  const [ref, shown] = useReveal<HTMLSpanElement>();

  useEffect(() => {
    const node = ref.current;
    const count = parseCount(value);
    if (!node || !shown || !count || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const formatter = countFormatter(count.decimals);
    const start = performance.now();
    let frame = 0;
    let written = value;

    // Each frame writes straight to the element, and only when the text changes. A state update
    // per frame would re-render this component 60 times a second for every figure on the page.
    const step = (now: number) => {
      const elapsed = (now - start) / DURATION_MS;
      const text = elapsed >= 1 ? value : countText(count, elapsed, formatter);
      if (text !== written) {
        node.textContent = text;
        written = text;
      }
      if (elapsed < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      node.textContent = value;
    };
  }, [ref, shown, value]);

  return <span ref={ref}>{value}</span>;
}
