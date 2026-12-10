import { describe, expect, it } from "vitest";

import { isAuthorizedCron } from "./cron-auth";

const SECRET = "a".repeat(64);

describe("isAuthorizedCron", () => {
  it("accepts exactly Bearer <secret>", () => {
    expect(isAuthorizedCron(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  it("rejects a missing, wrong or malformed header", () => {
    expect(isAuthorizedCron(null, SECRET)).toBe(false);
    expect(isAuthorizedCron("", SECRET)).toBe(false);
    expect(isAuthorizedCron(SECRET, SECRET)).toBe(false);
    expect(isAuthorizedCron(`bearer ${SECRET}`, SECRET)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${SECRET} `, SECRET)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${"b".repeat(64)}`, SECRET)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${SECRET.slice(0, 10)}`, SECRET)).toBe(false);
  });

  it("authorizes nobody when the secret is not configured", () => {
    expect(isAuthorizedCron("Bearer ", undefined)).toBe(false);
    expect(isAuthorizedCron("Bearer ", "")).toBe(false);
    expect(isAuthorizedCron("Bearer undefined", undefined)).toBe(false);
  });
});
