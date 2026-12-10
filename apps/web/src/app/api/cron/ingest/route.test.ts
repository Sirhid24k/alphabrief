import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HttpError } from "@/lib/data/http";

const runIngest = vi.hoisted(() => vi.fn());

vi.mock("@/lib/data/ingest", () => ({ runIngest }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/data/store", () => ({ createSupabaseStore: () => ({}) }));

import { GET, POST } from "./route";

const SECRET = "c".repeat(64);
const URL_UNDER_TEST = "https://alphabrief.test/api/cron/ingest";

function request(method: "GET" | "POST", authorization?: string) {
  return new Request(URL_UNDER_TEST, { method, headers: authorization ? { authorization } : undefined });
}

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  runIngest.mockReset();
  runIngest.mockResolvedValue({
    subnets: 137,
    snapshots: 137,
    takenAt: "2026-12-10T00:20:24.000Z",
    dryRun: false,
    durationMs: 2900,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("/api/cron/ingest", () => {
  it("rejects a request with no bearer token, and runs nothing", async () => {
    const response = await POST(request("POST"));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, error: "Unauthorized" });
    expect(runIngest).not.toHaveBeenCalled();
  });

  it("rejects a wrong token", async () => {
    const response = await POST(request("POST", `Bearer ${"d".repeat(64)}`));
    expect(response.status).toBe(401);
    expect(runIngest).not.toHaveBeenCalled();
  });

  it("rejects everyone when CRON_SECRET is not set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await POST(request("POST", "Bearer "));
    expect(response.status).toBe(401);
    expect(runIngest).not.toHaveBeenCalled();
  });

  it("runs the ingest for POST with the right token", async () => {
    const response = await POST(request("POST", `Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      subnets: 137,
      snapshots: 137,
      taken_at: "2026-12-10T00:20:24.000Z",
      duration_ms: 2900,
    });
    expect(runIngest).toHaveBeenCalledTimes(1);
  });

  it("runs the ingest for GET too, which is what Vercel Cron sends", async () => {
    const response = await GET(request("GET", `Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    expect(runIngest).toHaveBeenCalledTimes(1);
  });

  it("answers 502 when Taostats fails", async () => {
    runIngest.mockRejectedValue(
      new HttpError("HTTP 429 from https://api.taostats.io/v1/subnets/pools", {
        status: 429,
        url: "https://api.taostats.io/v1/subnets/pools",
        attempts: 4,
      }),
    );
    const response = await POST(request("POST", `Bearer ${SECRET}`));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ ok: false, error: expect.stringContaining("HTTP 429") });
  });

  it("answers 500 when the database write fails", async () => {
    runIngest.mockRejectedValue(new Error("Writing snapshots failed: timeout"));
    const response = await POST(request("POST", `Bearer ${SECRET}`));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: "Writing snapshots failed: timeout" });
  });
});
