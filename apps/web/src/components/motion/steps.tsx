"use client";

import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

import { useReveal } from "./use-reveal";

export interface Step {
  title: string;
  body: string;
}

/**
 * The design system's numbered steps. When the list scrolls into view its
 * progress line draws across, and each numbered dot fills with ink in turn.
 * Without JavaScript the steps read the same, with outlined dots.
 */
export function Steps({ steps, className }: { steps: readonly Step[]; className?: string }) {
  const [ref, shown] = useReveal<HTMLOListElement>();

  return (
    <ol ref={ref} className={cn("steps", shown && "in", className)}>
      {steps.map((step, index) => (
        <li key={step.title} style={{ "--d": index } as CSSProperties}>
          <strong>{step.title}</strong>
          <p>{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
