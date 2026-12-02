import { describe, expect, it } from "vitest";
import { z } from "zod";

import * as chutes from "./chutes";
import * as desearch from "./desearch";
import * as hippius from "./hippius";
import { budgetGuard, getSubnet, NotImplementedError, SUBNETS, track } from "./registry";
import * as sn13 from "./sn13";

describe("SUBNETS", () => {
  it("lists the four integrated subnets with their netuids", () => {
    expect(SUBNETS.map((s) => [s.key, s.netuid])).toEqual([
      ["chutes", 64],
      ["desearch", 22],
      ["sn13", 13],
      ["hippius", 75],
    ]);
  });

  it("gives every subnet a distinct netuid and a distinct role", () => {
    expect(new Set(SUBNETS.map((s) => s.netuid)).size).toBe(SUBNETS.length);
    expect(new Set(SUBNETS.map((s) => s.role)).size).toBe(SUBNETS.length);
    for (const subnet of SUBNETS) expect(subnet.job.length).toBeGreaterThan(0);
  });

  it("looks a subnet up by key", () => {
    expect(getSubnet("hippius").netuid).toBe(75);
  });
});

describe("subnet module stubs", () => {
  const messages: chutes.ChatMessage[] = [{ role: "user", content: "hello" }];

  const pending: Array<[string, () => Promise<unknown>]> = [
    ["registry.track", () => track("chutes", "chat", async () => "ok")],
    ["registry.budgetGuard", () => budgetGuard()],
    ["chutes.chat", () => chutes.chat(messages)],
    ["chutes.json", () => chutes.json(z.object({ ok: z.boolean() }), messages)],
    ["desearch.searchWeb", () => desearch.searchWeb("chutes bittensor subnet 64")],
    ["desearch.searchX", () => desearch.searchX("chutes", { sinceDays: 7 })],
    ["desearch.extract", () => desearch.extract("https://example.com")],
    [
      "sn13.fetchPosts",
      () =>
        sn13.fetchPosts({
          platform: "x",
          keywords: ["SN64"],
          since: new Date("2026-12-01"),
          until: new Date("2026-12-02"),
          limit: 10,
        }),
    ],
    ["hippius.putObject", () => hippius.putObject("evidence/abc.json", "{}", "application/json")],
    ["hippius.getObject", () => hippius.getObject("evidence/abc.json")],
    ["hippius.presign", () => hippius.presign("evidence/abc.json", 60)],
    ["hippius.headObject", () => hippius.headObject("evidence/abc.json")],
  ];

  it.each(pending)("%s rejects with NotImplementedError", async (_name, call) => {
    await expect(call()).rejects.toBeInstanceOf(NotImplementedError);
  });

  it("chutes.streamChat throws NotImplementedError", () => {
    expect(() => chutes.streamChat(messages)).toThrow(NotImplementedError);
  });
});
