/**
 * The y-axis of a line chart: a range around the data and round tick values
 * inside it.
 *
 * Two things a chart library's defaults get wrong for these figures:
 *   - Fitted exactly to the data, a series that moved 0.3% fills the plot and
 *     reads as a swing. The range here is never narrower than a tenth of the
 *     data's average.
 *   - Ticks should be numbers a reader can hold: 6%, 7%, 8%, not 6.59%, 7.5%.
 *
 * Pure: no DOM.
 */

export interface AxisScale {
  /** Lowest and highest value on the axis. Both are ticks. */
  domain: [number, number];
  /** Evenly spaced round values, lowest first. */
  ticks: number[];
}

export interface AxisScaleOptions {
  /** About how many ticks to aim for. Default 4. */
  count?: number;
  /** The range is at least this fraction of the data's average. Default 0.1. */
  minSpanRatio?: number;
}

/** The nearest of 1, 2, 2.5 or 5 times a power of ten at or above `rough`. */
export function niceStep(rough: number): number {
  if (!Number.isFinite(rough) || rough <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const fraction = rough / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

/** Removes the float noise of repeated addition: 0.07 + 0.01 is 0.08, not 0.08000000000000002. */
function clean(value: number): number {
  return Number(value.toPrecision(12));
}

export function axisScale(values: readonly number[], options: AxisScaleOptions = {}): AxisScale {
  const usable = values.filter((value) => Number.isFinite(value));
  if (usable.length === 0) return { domain: [0, 1], ticks: [0, 1] };

  const count = Math.max(2, options.count ?? 4);
  const min = Math.min(...usable);
  const max = Math.max(...usable);
  const mean = usable.reduce((sum, value) => sum + value, 0) / usable.length;
  const span = Math.max(max - min, Math.abs(mean) * (options.minSpanRatio ?? 0.1)) || 1;
  const middle = (min + max) / 2;

  let low = middle - span / 2;
  const high = middle + span / 2;
  // A measure that is never negative does not get an axis that dips below zero.
  if (min >= 0) low = Math.max(0, low);

  const step = niceStep((high - low) / (count - 1));
  const first = Math.floor(low / step + 1e-9) * step;
  const last = Math.ceil(high / step - 1e-9) * step;

  const ticks: number[] = [];
  for (let index = 0; index <= Math.round((last - first) / step); index += 1) ticks.push(clean(first + index * step));

  return { domain: [ticks[0], ticks[ticks.length - 1]], ticks };
}
