import type { SVGProps } from "react";

/** The AlphaBrief mark: a single-stroke alpha, drawn in the current text colour. */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      className="mark"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M20.5 5C17.5 13 14 19 9 19a6 7 0 0 1 0-14c5 0 8.5 6 11.5 14" />
    </svg>
  );
}
