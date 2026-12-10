"use client";

import { useEffect, useState } from "react";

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
  const [text, setText] = useState(value);

  useEffect(() => {
    const match = /^([^0-9]*)([0-9][0-9,]*\.?[0-9]*)(.*)$/.exec(value);
    if (!shown || !match || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(value);
      return;
    }

    const [, prefix, digits, suffix] = match;
    const target = Number.parseFloat(digits.replace(/,/g, ""));
    const decimals = (digits.split(".")[1] ?? "").length;
    const start = performance.now();
    let frame = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      if (progress >= 1) {
        setText(value);
        return;
      }
      const current = target * (1 - (1 - progress) ** 4);
      setText(
        `${prefix}${current.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`,
      );
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [shown, value]);

  return <span ref={ref}>{text}</span>;
}
