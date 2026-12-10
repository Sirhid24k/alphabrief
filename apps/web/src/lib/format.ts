/**
 * How numbers, dates and addresses are written across the app.
 *
 * Everything is formatted with a fixed locale and in UTC, so the server and
 * the browser always produce the same text (no hydration mismatch) and two
 * readers in different places see the same figure.
 */

/** Shown where a figure is missing. A missing value is never written as 0. */
export const EMPTY = "–";

/** A real minus sign, the same width as a plus in tabular figures. */
const MINUS = "−";

type MaybeNumber = number | null | undefined;

function isNumber(value: MaybeNumber): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function grouped(value: number, minDigits: number, maxDigits: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: minDigits, maximumFractionDigits: maxDigits });
}

/** A fraction as a percentage: 0.0688 is "6.88%". */
export function formatPercent(fraction: MaybeNumber, digits = 2): string {
  if (!isNumber(fraction)) return EMPTY;
  return `${grouped(fraction * 100, digits, digits)}%`;
}

/** A fraction as a percentage for an axis tick, with no padding zeros: 0.06 is "6%", 0.075 is "7.5%". */
export function formatPercentTick(fraction: MaybeNumber): string {
  if (!isNumber(fraction)) return EMPTY;
  return `${Number((fraction * 100).toFixed(3))}%`;
}

/**
 * A change as a signed percentage: 0.034 is "+3.4%", -0.2 is "−20.0%". Zero carries no sign.
 * A rise past 999% is written ">999%": it means the starting value was next to nothing, and
 * the exact multiple ("+9,313,379.2%") says less than that does.
 */
export function formatSignedPercent(fraction: MaybeNumber, digits = 1): string {
  if (!isNumber(fraction)) return EMPTY;
  if (fraction >= 9.995) return ">999%";
  const text = grouped(Math.abs(fraction) * 100, digits, digits);
  if (Number(text.replace(/,/g, "")) === 0) return `${text}%`;
  return `${fraction > 0 ? "+" : MINUS}${text}%`;
}

/** A whole number with thousands separators. */
export function formatCount(value: MaybeNumber): string {
  return isNumber(value) ? grouped(value, 0, 0) : EMPTY;
}

/**
 * An amount, short enough for a table cell: 379,479 is "379.5K", 1,518 is
 * "1,518", 0.0573 is "0.0573". Thousands and millions keep one decimal.
 */
export function formatAmount(value: MaybeNumber): string {
  if (!isNumber(value)) return EMPTY;
  const size = Math.abs(value);
  const sign = value < 0 ? MINUS : "";
  if (size >= 999_950) return `${sign}${grouped(size / 1_000_000, 1, 2)}M`;
  if (size >= 10_000) return `${sign}${grouped(size / 1_000, 1, 1)}K`;
  if (size >= 100) return `${sign}${grouped(size, 0, 0)}`;
  if (size >= 1) return `${sign}${grouped(size, 0, 2)}`;
  if (size === 0) return "0";
  // Below 1: four significant digits, so a small alpha price keeps its meaning.
  // Written with toFixed, which never switches to exponent notation.
  const decimals = Math.min(12, 3 - Math.floor(Math.log10(size)));
  return `${sign}${size.toFixed(decimals).replace(/0+$/, "").replace(/\.$/, "")}`;
}

/** Like `formatAmount`, with a plus on gains: for flows, where the sign is the point. */
export function formatSignedAmount(value: MaybeNumber): string {
  if (!isNumber(value)) return EMPTY;
  const text = formatAmount(value);
  return value > 0 ? `+${text}` : text;
}

/** An amount in full, for a title or a tooltip: "379,479.02". */
export function formatExact(value: MaybeNumber, maxDigits = 4): string {
  if (!isNumber(value)) return EMPTY;
  const text = grouped(Math.abs(value), 0, maxDigits);
  return value < 0 ? `${MINUS}${text}` : text;
}

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const TIME = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Dec 10, 2026", in UTC. */
export function formatDate(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? DATE.format(date) : EMPTY;
}

/** "Dec 10", in UTC: for chart axes, where the year is on the chart already. */
export function formatDay(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? DAY.format(date) : EMPTY;
}

/** "Dec 10, 2026, 00:55 UTC". */
export function formatDateTime(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? `${DATE.format(date)}, ${TIME.format(date)} UTC` : EMPTY;
}

const DAY_MS = 86_400_000;

/** Days from `iso` to `now`, as a fraction. Null when the date is missing or invalid. */
export function daysBetween(iso: string | null | undefined, now: Date): number | null {
  const date = parse(iso);
  return date ? (now.getTime() - date.getTime()) / DAY_MS : null;
}

/** An age in the largest unit that reads naturally: "12 days", "7 months", "2.1 years". */
export function formatAge(days: MaybeNumber): string {
  if (!isNumber(days) || days < 0) return EMPTY;
  if (days < 1) return "under a day";
  if (days < 60) {
    const whole = Math.floor(days);
    return whole === 1 ? "1 day" : `${whole} days`;
  }
  if (days < 730) return `${Math.floor(days / 30.4375)} months`;
  return `${(days / 365.25).toFixed(1)} years`;
}

/** How long ago, for "updated" lines: "just now", "40 minutes ago", "5 hours ago", "3 days ago". */
export function formatAgo(days: MaybeNumber): string {
  if (!isNumber(days) || days < 0) return EMPTY;
  const minutes = Math.floor(days * 1440);
  if (minutes < 2) return "just now";
  if (minutes < 120) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hours ago`;
  return `${Math.floor(days)} days ago`;
}

/**
 * An address shortened in the middle: "5FRYKh…UhAyS9". Show the full value in
 * a `title` wherever this is used.
 */
export function shortAddress(address: string | null | undefined, keep = 6): string {
  if (!address) return EMPTY;
  return address.length <= keep * 2 + 1 ? address : `${address.slice(0, keep)}…${address.slice(-keep)}`;
}

/** A URL as people say it: no scheme, no "www.", no trailing slash. */
export function displayUrl(url: string | null | undefined): string {
  if (!url) return EMPTY;
  return url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
}

/** Ends a message with a full stop if it has no closing punctuation, so it can sit before another sentence. */
export function asSentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}
