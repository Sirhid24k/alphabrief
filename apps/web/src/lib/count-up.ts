/**
 * The design system's counter, as pure pieces: what in a figure counts, and
 * the text to show at a given moment of the run.
 *
 * Pure: no DOM and no clock.
 */

export interface Count {
  /** Text before the number, kept as it is. */
  prefix: string;
  /** The number the figure ends on. */
  target: number;
  /** Decimal places the figure is written with. */
  decimals: number;
  /** Text after the number, kept as it is. */
  suffix: string;
}

/** Splits "48.2%" or "1,204" into the number and what surrounds it. Null when the text has no number. */
export function parseCount(value: string): Count | null {
  const match = /^([^0-9]*)([0-9][0-9,]*\.?[0-9]*)(.*)$/.exec(value);
  if (!match) return null;
  const [, prefix, digits, suffix] = match;
  return {
    prefix,
    target: Number.parseFloat(digits.replace(/,/g, "")),
    decimals: (digits.split(".")[1] ?? "").length,
    suffix,
  };
}

/** How much of the number is reached (0 to 1) when that much of the time has passed (0 to 1): ease-out quart. */
export function countProgress(elapsed: number): number {
  const time = Math.min(1, Math.max(0, elapsed));
  return 1 - (1 - time) ** 4;
}

/** One formatter for a whole run. Building one for every frame is the slow part of formatting a number. */
export function countFormatter(decimals: number): Intl.NumberFormat {
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** The figure as it reads when `elapsed` (0 to 1) of the run has passed. */
export function countText(count: Count, elapsed: number, formatter: Intl.NumberFormat): string {
  return `${count.prefix}${formatter.format(count.target * countProgress(elapsed))}${count.suffix}`;
}
