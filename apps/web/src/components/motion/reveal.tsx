"use client";

import type { CSSProperties, ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useReveal } from "./use-reveal";

interface RevealProps {
  as?: "div" | "p" | "span" | "section" | "ul" | "ol" | "li";
  /** Stagger step: each step delays the entrance by 80ms. Four or five is the most a group needs. */
  delay?: number;
  className?: string;
  children: ReactNode;
}

/** Fades and rises its content into place the first time it scrolls into view. */
export function Reveal({ as = "div", delay = 0, className, children }: RevealProps) {
  const [ref, shown] = useReveal<HTMLElement>();
  // Widened on purpose: one HTMLElement ref serves every tag this component can render.
  const Tag = as as ElementType;

  return (
    <Tag
      ref={ref}
      data-reveal=""
      className={cn(className, shown && "in")}
      style={delay ? ({ "--d": delay } as CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
