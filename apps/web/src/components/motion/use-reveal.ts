"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Entrance trigger from the design system's motion layer: fires once, when the
 * element is 8% inside the viewport bottom, or at once under reduced motion.
 */
export function useReveal<T extends Element>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      // Under reduced motion every element counts as in view, so it shows at once.
      { rootMargin: reduce ? "100% 0px 100% 0px" : "0px 0px -8% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, shown] as const;
}
