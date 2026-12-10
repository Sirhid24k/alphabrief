/**
 * Small, pure calculations over subnet metrics: relative change, direction of
 * a series, and the factual flags the explorer and the briefs show.
 *
 * A flag states something measurable ("emission share fell 24% in 7 days").
 * It is never advice, and its wording never says what to do about it.
 *
 * No network and no clock in here.
 */

type MaybeNumber = number | null | undefined;

function isNumber(value: MaybeNumber): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Relative change from `from` to `to`, as a fraction: 0.25 is +25%, -0.5 is -50%.
 * Measured against the size of `from`, so a move from -4 to -2 is +0.5.
 * Null when either value is missing, or when `from` is zero (no base to compare to).
 */
export function pctChange(from: MaybeNumber, to: MaybeNumber): number | null {
  if (!isNumber(from) || !isNumber(to) || from === 0) return null;
  return (to - from) / Math.abs(from);
}

export type TrendDirection = "up" | "down" | "flat";

export interface Trend {
  direction: TrendDirection;
  /** First value to last value, as a fraction. Null when the first value is zero. */
  change: number | null;
  from: number;
  to: number;
  /** How many usable values the series had. */
  points: number;
}

export interface TrendOptions {
  /** A change smaller than this, either way, counts as flat. Default 0.02 (2%). */
  flatBand?: number;
}

/**
 * Direction of a series, oldest value first. Missing values are skipped.
 * Null when fewer than two values remain: one point has no direction.
 */
export function trend(values: readonly MaybeNumber[], options: TrendOptions = {}): Trend | null {
  const usable = values.filter(isNumber);
  if (usable.length < 2) return null;

  const from = usable[0];
  const to = usable[usable.length - 1];
  const change = pctChange(from, to);
  const flatBand = options.flatBand ?? 0.02;

  let direction: TrendDirection;
  if (change === null) {
    // The series starts at zero, so there is no percentage. Any move away from zero is a direction.
    direction = to > from ? "up" : to < from ? "down" : "flat";
  } else {
    direction = Math.abs(change) < flatBand ? "flat" : change > 0 ? "up" : "down";
  }

  return { direction, change, from, to, points: usable.length };
}

export type FlagKey =
  | "emission_drop"
  | "net_outflow_streak"
  | "stake_concentration"
  | "incentive_concentration"
  | "recently_registered";

export interface Flag {
  key: FlagKey;
  /** A few words, for a chip. */
  label: string;
  /** One full sentence with the figure behind the flag. */
  detail: string;
}

export interface FlagInput {
  /** Change in emission share over the last 7 days, as a fraction. */
  emissionShareChange7d?: number | null;
  /**
   * Emission share 7 days ago, 0 to 1. When given, a fall is flagged only if
   * this was at least `emissionFloor`: a share that was already next to nothing
   * can halve without that meaning anything. Leave it out to judge the change alone.
   */
  emissionShare7dAgo?: number | null;
  /** Net TAO flow through the subnet pool per day, oldest first. Negative means TAO left. */
  netFlowDaily?: readonly MaybeNumber[];
  /** Herfindahl index of validator stake weight, 0 to 1. */
  hhiStake?: number | null;
  /** Herfindahl index of miner incentive, 0 to 1. */
  hhiIncentive?: number | null;
  /** Days since the netuid was registered to its current owner. */
  ageDays?: number | null;
}

export interface FlagThresholds {
  /** Emission share change over 7 days at or below which the flag is raised. Default -0.2. */
  emissionDrop: number;
  /**
   * The smallest emission share, 7 days ago, whose fall is worth a flag.
   * Default 0.001: a thousandth of all emission, about a seventh of an even split across 137 subnets.
   */
  emissionFloor: number;
  /** Consecutive days of net outflow that raise the flag. Default 3. */
  outflowDays: number;
  /** A Herfindahl index above this is "highly concentrated". Default 0.25, the usual antitrust line. */
  hhiHigh: number;
  /** A subnet younger than this many days is flagged as recently registered. Default 30. */
  youngDays: number;
}

export const DEFAULT_FLAG_THRESHOLDS: FlagThresholds = {
  emissionDrop: -0.2,
  emissionFloor: 0.001,
  outflowDays: 3,
  hhiHigh: 0.25,
  youngDays: 30,
};

function percent(fraction: number): string {
  return `${(Math.abs(fraction) * 100).toFixed(1)}%`;
}

function days(count: number): string {
  return count === 1 ? "1 day" : `${count} days`;
}

/**
 * The flags a subnet's figures raise, in a fixed order. A figure that is
 * missing raises nothing: no data is not a warning.
 */
export function flags(input: FlagInput, thresholds: Partial<FlagThresholds> = {}): Flag[] {
  const limits = { ...DEFAULT_FLAG_THRESHOLDS, ...thresholds };
  const result: Flag[] = [];

  const drop = input.emissionShareChange7d;
  const base = input.emissionShare7dAgo;
  const material = base === undefined || (isNumber(base) && base >= limits.emissionFloor);
  if (isNumber(drop) && drop <= limits.emissionDrop && material) {
    result.push({
      key: "emission_drop",
      label: `Emission share down ${percent(drop)} in 7 days`,
      detail: `Its share of TAO emission fell ${percent(drop)} over the last 7 days.`,
    });
  }

  const recent = (input.netFlowDaily ?? []).slice(-limits.outflowDays);
  if (recent.length === limits.outflowDays && recent.every((value) => isNumber(value) && value < 0)) {
    result.push({
      key: "net_outflow_streak",
      label: `Net outflow ${days(limits.outflowDays)} running`,
      detail: `More TAO left the subnet pool than entered it on each of the last ${days(limits.outflowDays)}.`,
    });
  }

  if (isNumber(input.hhiStake) && input.hhiStake > limits.hhiHigh) {
    result.push({
      key: "stake_concentration",
      label: "Validator stake is concentrated",
      detail: `The Herfindahl index of validator stake weight is ${input.hhiStake.toFixed(3)}. Above ${limits.hhiHigh} counts as highly concentrated.`,
    });
  }

  if (isNumber(input.hhiIncentive) && input.hhiIncentive > limits.hhiHigh) {
    result.push({
      key: "incentive_concentration",
      label: "Miner incentive is concentrated",
      detail: `The Herfindahl index of miner incentive is ${input.hhiIncentive.toFixed(3)}. Above ${limits.hhiHigh} counts as highly concentrated.`,
    });
  }

  const age = input.ageDays;
  if (isNumber(age) && age >= 0 && age < limits.youngDays) {
    const whole = Math.floor(age);
    result.push({
      key: "recently_registered",
      label: whole === 0 ? "Registered in the last day" : `Registered ${days(whole)} ago`,
      detail: `This netuid was registered ${whole === 0 ? "less than a day" : days(whole)} ago, so it has little history of its own.`,
    });
  }

  return result;
}
