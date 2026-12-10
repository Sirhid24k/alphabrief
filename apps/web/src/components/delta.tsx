import { EMPTY, formatSignedPercent } from "@/lib/format";

interface DeltaProps {
  /** The change as a fraction: 0.034 is +3.4%. Null when it is not known. */
  value: number | null;
  /** What the change is measured over, for screen readers: "over 7 days". */
  period?: string;
}

/**
 * A signed change with an arrow. Direction is carried by the sign and the
 * arrow, never by colour: a rise is not "good" and a fall is not "bad" here,
 * and green is reserved for verified facts.
 *
 * The arrow is drawn by CSS from the class (see `.delta` in app.css), not by
 * an SVG element: the explorer shows one of these per row, and three fewer
 * nodes per row is 400 fewer for the browser to build and React to hydrate.
 */
export function Delta({ value, period }: DeltaProps) {
  if (value === null || !Number.isFinite(value)) return <span className="delta none">{EMPTY}</span>;

  const text = formatSignedPercent(value);
  // "0.0%" is flat; "+3.4%", "−20.0%" and ">999%" are not.
  const flat = /^0(\.0+)?%$/.test(text);
  const direction = flat ? "flat" : value > 0 ? "up" : "down";

  return (
    <span className={`delta ${direction}`}>
      {text}
      {period && <span className="sr-only"> {period}</span>}
    </span>
  );
}
