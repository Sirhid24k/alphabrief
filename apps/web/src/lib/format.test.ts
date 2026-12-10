import { describe, expect, it } from "vitest";

import {
  asSentence,
  daysBetween,
  displayUrl,
  EMPTY,
  formatAge,
  formatAgo,
  formatAmount,
  formatCount,
  formatDate,
  formatDateTime,
  formatDay,
  formatExact,
  formatPercent,
  formatPercentTick,
  formatSignedAmount,
  formatSignedPercent,
  shortAddress,
} from "./format";

describe("percentages", () => {
  it("writes a fraction as a percentage", () => {
    expect(formatPercent(0.068797368869)).toBe("6.88%");
    expect(formatPercent(1)).toBe("100.00%");
    expect(formatPercent(0.989, 1)).toBe("98.9%");
    expect(formatPercent(0)).toBe("0.00%");
  });

  it("writes an axis tick without padding zeros", () => {
    expect(formatPercentTick(0.06)).toBe("6%");
    expect(formatPercentTick(0.075)).toBe("7.5%");
    expect(formatPercentTick(0.1)).toBe("10%");
    expect(formatPercentTick(0.0005)).toBe("0.05%");
    expect(formatPercentTick(0)).toBe("0%");
    expect(formatPercentTick(null)).toBe(EMPTY);
  });

  it("signs a change, with a real minus", () => {
    expect(formatSignedPercent(0.034)).toBe("+3.4%");
    expect(formatSignedPercent(-0.2)).toBe("−20.0%");
    expect(formatSignedPercent(9.5)).toBe("+950.0%");
  });

  it("stops counting past 999%, where the starting value was next to nothing", () => {
    expect(formatSignedPercent(12.5)).toBe(">999%");
    expect(formatSignedPercent(93_133.79)).toBe(">999%");
    expect(formatSignedPercent(9.994)).toBe("+999.4%");
    // A fall cannot pass 100%, so it is never capped.
    expect(formatSignedPercent(-1)).toBe("−100.0%");
  });

  it("gives zero no sign, including a change that rounds to zero", () => {
    expect(formatSignedPercent(0)).toBe("0.0%");
    expect(formatSignedPercent(-0.0004)).toBe("0.0%");
    expect(formatSignedPercent(0.0004)).toBe("0.0%");
  });

  it("writes a missing value as a dash, never as zero", () => {
    expect(formatPercent(null)).toBe(EMPTY);
    expect(formatSignedPercent(undefined)).toBe(EMPTY);
    expect(formatPercent(Number.NaN)).toBe(EMPTY);
  });
});

describe("amounts", () => {
  it("shortens thousands and millions", () => {
    expect(formatAmount(379479.0247)).toBe("379.5K");
    expect(formatAmount(12_345)).toBe("12.3K");
    expect(formatAmount(1_234_567)).toBe("1.23M");
    expect(formatAmount(999_960)).toBe("1.0M");
  });

  it("keeps amounts under ten thousand in full", () => {
    expect(formatAmount(9_999)).toBe("9,999");
    expect(formatAmount(1518.477)).toBe("1,518");
    expect(formatAmount(15.437)).toBe("15.44");
    expect(formatAmount(3)).toBe("3");
  });

  it("keeps four significant digits below one", () => {
    expect(formatAmount(0.057330393)).toBe("0.05733");
    expect(formatAmount(0.000012346)).toBe("0.00001235");
    expect(formatAmount(0.5)).toBe("0.5");
    expect(formatAmount(0.0000000012)).toBe("0.0000000012");
    expect(formatAmount(0)).toBe("0");
  });

  it("writes negatives with a real minus", () => {
    expect(formatAmount(-1518.477)).toBe("−1,518");
    expect(formatAmount(-25_000)).toBe("−25.0K");
  });

  it("adds a plus to a gain only in the signed form", () => {
    expect(formatSignedAmount(1204.2)).toBe("+1,204");
    expect(formatSignedAmount(-1518.477)).toBe("−1,518");
    expect(formatSignedAmount(0)).toBe("0");
  });

  it("writes an amount in full for a title", () => {
    expect(formatExact(379479.024723880964)).toBe("379,479.0247");
    expect(formatExact(-1518.477564882, 2)).toBe("−1,518.48");
  });

  it("groups a count", () => {
    expect(formatCount(256)).toBe("256");
    expect(formatCount(9_688_612)).toBe("9,688,612");
  });

  it("writes a missing value as a dash", () => {
    expect(formatAmount(null)).toBe(EMPTY);
    expect(formatSignedAmount(undefined)).toBe(EMPTY);
    expect(formatExact(null)).toBe(EMPTY);
    expect(formatCount(null)).toBe(EMPTY);
  });
});

describe("dates", () => {
  it("writes dates in UTC, whatever the offset in the input", () => {
    expect(formatDate("2026-12-10T00:55:00+00:00")).toBe("Dec 10, 2026");
    expect(formatDate("2026-12-10T00:30:00+01:00")).toBe("Dec 9, 2026");
    expect(formatDay("2026-12-03T10:30:12Z")).toBe("Dec 3");
    expect(formatDateTime("2026-12-10T00:55:00+00:00")).toBe("Dec 10, 2026, 00:55 UTC");
  });

  it("writes a missing or invalid date as a dash", () => {
    expect(formatDate(null)).toBe(EMPTY);
    expect(formatDate("not a date")).toBe(EMPTY);
    expect(formatDateTime(undefined)).toBe(EMPTY);
  });

  it("counts days between a date and now", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(daysBetween("2026-12-09T12:00:00Z", now)).toBe(1);
    expect(daysBetween("2026-12-10T00:00:00Z", now)).toBe(0.5);
    expect(daysBetween(null, now)).toBeNull();
    expect(daysBetween("nope", now)).toBeNull();
  });

  it("writes an age in the unit that reads naturally", () => {
    expect(formatAge(0.4)).toBe("under a day");
    expect(formatAge(1.9)).toBe("1 day");
    expect(formatAge(12.7)).toBe("12 days");
    expect(formatAge(59.9)).toBe("59 days");
    expect(formatAge(200)).toBe("6 months");
    expect(formatAge(719)).toBe("23 months");
    expect(formatAge(1361)).toBe("3.7 years");
    expect(formatAge(-1)).toBe(EMPTY);
    expect(formatAge(null)).toBe(EMPTY);
  });

  it("writes how long ago something happened", () => {
    expect(formatAgo(0)).toBe("just now");
    expect(formatAgo(40 / 1440)).toBe("40 minutes ago");
    expect(formatAgo(5.2 / 24)).toBe("5 hours ago");
    expect(formatAgo(3.4)).toBe("3 days ago");
    expect(formatAgo(null)).toBe(EMPTY);
  });
});

describe("asSentence", () => {
  it("closes a message that has no full stop", () => {
    expect(asSentence("Reading subnets failed: fetch failed")).toBe("Reading subnets failed: fetch failed.");
    expect(asSentence("  spaced out  ")).toBe("spaced out.");
  });

  it("leaves closing punctuation alone", () => {
    expect(asSentence("It sleeps when idle.")).toBe("It sleeps when idle.");
    expect(asSentence("Really?")).toBe("Really?");
  });
});

describe("addresses and links", () => {
  it("shortens an address in the middle", () => {
    expect(shortAddress("5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9")).toBe("5FRYKh…UhAyS9");
    expect(shortAddress("5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9", 4)).toBe("5FRY…AyS9");
  });

  it("leaves a short value alone", () => {
    expect(shortAddress("5FRYKhUhAyS9")).toBe("5FRYKhUhAyS9");
    expect(shortAddress(null)).toBe(EMPTY);
  });

  it("writes a URL the way people say it", () => {
    expect(displayUrl("https://chutes.ai")).toBe("chutes.ai");
    expect(displayUrl("https://www.hippius.com/")).toBe("hippius.com");
    expect(displayUrl("https://github.com/chutesai/chutes")).toBe("github.com/chutesai/chutes");
    expect(displayUrl(null)).toBe(EMPTY);
  });
});
