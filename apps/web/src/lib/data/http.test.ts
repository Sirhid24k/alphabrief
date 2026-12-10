import { describe, expect, it } from "vitest";

import { fetchJson, HttpError, parseRetryAfter } from "./http";

const URL_UNDER_TEST = "https://api.example.com/v1/things?limit=1";

/** A fetch that plays back the given outcomes in order, then repeats the last one. */
function scripted(outcomes: (Response | Error)[]) {
  const calls: { url: string; headers: Headers }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), headers: new Headers(init?.headers) });
    const outcome = outcomes[Math.min(calls.length, outcomes.length) - 1];
    if (outcome instanceof Error) throw outcome;
    return outcome.clone();
  };
  const sleeps: number[] = [];
  const options = {
    fetchImpl,
    sleep: async (ms: number) => {
      sleeps.push(ms);
    },
    random: () => 0,
  };
  return { calls, sleeps, options };
}

const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers });

describe("parseRetryAfter", () => {
  const now = Date.parse("2026-12-10T00:00:00Z");

  it("reads seconds", () => {
    expect(parseRetryAfter("30", now)).toBe(30_000);
    expect(parseRetryAfter("0", now)).toBe(0);
  });

  it("reads an HTTP date, and never returns a negative wait", () => {
    expect(parseRetryAfter("Thu, 10 Dec 2026 00:00:45 GMT", now)).toBe(45_000);
    expect(parseRetryAfter("Wed, 09 Dec 2026 23:59:00 GMT", now)).toBe(0);
  });

  it("is null when the header is missing or not understood", () => {
    expect(parseRetryAfter(null, now)).toBeNull();
    expect(parseRetryAfter("soon", now)).toBeNull();
  });
});

describe("fetchJson", () => {
  it("returns the parsed body and sends the caller's headers", async () => {
    const { calls, options } = scripted([json({ ok: true })]);
    const body = await fetchJson(URL_UNDER_TEST, { ...options, headers: { Authorization: "key" } });

    expect(body).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].headers.get("authorization")).toBe("key");
    expect(calls[0].headers.get("accept")).toBe("application/json");
  });

  it("retries a network error and succeeds", async () => {
    const { calls, sleeps, options } = scripted([new TypeError("fetch failed"), json({ ok: true })]);

    expect(await fetchJson(URL_UNDER_TEST, options)).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(sleeps).toEqual([1_000]);
  });

  it("doubles the wait on each retry and caps it", async () => {
    const { sleeps, options } = scripted([json({ message: "down" }, 500)]);
    await expect(
      fetchJson(URL_UNDER_TEST, { ...options, maxRetries: 5, baseDelayMs: 1_000, maxDelayMs: 5_000 }),
    ).rejects.toBeInstanceOf(HttpError);

    expect(sleeps).toEqual([1_000, 2_000, 4_000, 5_000, 5_000]);
  });

  it("starts at 15 s for a 429 without Retry-After", async () => {
    const { sleeps, options } = scripted([json({ message: "slow down" }, 429), json({ ok: true })]);
    await fetchJson(URL_UNDER_TEST, options);
    expect(sleeps).toEqual([15_000]);
  });

  it("fails at once on a status that a retry cannot fix", async () => {
    for (const status of [400, 401, 403, 404]) {
      const { calls, sleeps, options } = scripted([json({ status_code: status, message: "no" }, status)]);
      const failure = await fetchJson(URL_UNDER_TEST, options).catch((caught: unknown) => caught);

      expect(failure).toBeInstanceOf(HttpError);
      expect((failure as HttpError).status).toBe(status);
      expect((failure as HttpError).attempts).toBe(1);
      expect(calls).toHaveLength(1);
      expect(sleeps).toEqual([]);
    }
  });

  it("puts the API's own message in the error, and no request header", async () => {
    const { options } = scripted([json({ status_code: 400, message: "limit must be at most 200" }, 400)]);
    const failure = await fetchJson(URL_UNDER_TEST, {
      ...options,
      headers: { Authorization: "tao-secret:signature" },
    }).catch((caught: unknown) => caught);

    expect((failure as HttpError).message).toBe(`HTTP 400 from ${URL_UNDER_TEST}: limit must be at most 200`);
    expect((failure as HttpError).message).not.toContain("tao-secret");
  });

  it("reports a network failure that never recovers", async () => {
    const { calls, options } = scripted([new TypeError("fetch failed")]);
    const failure = await fetchJson(URL_UNDER_TEST, { ...options, maxRetries: 2 }).catch((caught: unknown) => caught);

    expect(failure).toBeInstanceOf(HttpError);
    expect((failure as HttpError).status).toBe(0);
    expect((failure as HttpError).message).toContain("failed after 3 attempts: fetch failed");
    expect(calls).toHaveLength(3);
  });

  it("handles an error body that is not JSON", async () => {
    const { options } = scripted([new Response("<html>Bad   Gateway</html>", { status: 400 })]);
    await expect(fetchJson(URL_UNDER_TEST, options)).rejects.toThrow("HTTP 400 from");
    await expect(fetchJson(URL_UNDER_TEST, options)).rejects.toThrow("<html>Bad Gateway</html>");
  });
});
