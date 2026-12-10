import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { fixture, type FixtureName } from "../../../test/fixtures/taostats";
import {
  blockEmissionSchema,
  envelopeSchema,
  identitySchema,
  metricsSchema,
  poolAggregateSchema,
  poolSchema,
  subnetHistorySchema,
} from "./taostats-schemas";

const CASES: [FixtureName, z.ZodType, number][] = [
  ["pools", poolSchema, 137],
  ["metrics", metricsSchema, 137],
  ["identities", identitySchema, 137],
  ["pools-aggregate", poolAggregateSchema, 137],
  ["pools-history", poolSchema, 8],
  ["subnets-history", subnetHistorySchema, 4],
  ["tokenomics-emission", blockEmissionSchema, 3],
];

describe("Taostats schemas against recorded responses", () => {
  it.each(CASES)("parses every row of %s", (name, schema, count) => {
    const body = fixture(name);
    expect(envelopeSchema.safeParse(body).success).toBe(true);
    expect(body.data).toHaveLength(count);
    for (const row of body.data) {
      const result = schema.safeParse(row);
      expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
    }
  });

  it("keeps fields the schema does not name, so the raw payload stays whole", () => {
    const [row] = fixture("pools").data;
    const parsed = poolSchema.parse(row);
    expect(parsed).toEqual(row);
    expect(parsed.alpha_in_pool).toBe(row.alpha_in_pool);
  });
});

describe("Taostats schemas reject what the mapping cannot handle", () => {
  const pool = () => fixture("pools").data[64];

  it("rejects an amount that is a number instead of a RAO string", () => {
    expect(poolSchema.safeParse({ ...pool(), tao_in_pool: 187089335816892 }).success).toBe(false);
  });

  it("rejects exponent notation in a decimal", () => {
    expect(poolSchema.safeParse({ ...pool(), price: "5.7e-2" }).success).toBe(false);
  });

  it("rejects a missing netuid and a bad timestamp", () => {
    const withoutNetuid = pool();
    delete withoutNetuid.netuid;
    expect(poolSchema.safeParse(withoutNetuid).success).toBe(false);
    expect(poolSchema.safeParse({ ...pool(), timestamp: "yesterday" }).success).toBe(false);
  });

  it("accepts the nulls Taostats documents", () => {
    const metrics = fixture("metrics").data[64];
    const result = metricsSchema.safeParse({
      ...metrics,
      owner: null,
      registration_timestamp: null,
      emission: null,
      excess_tao: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an envelope without pagination", () => {
    expect(envelopeSchema.safeParse({ data: [] }).success).toBe(false);
    expect(envelopeSchema.safeParse({ status_code: 400, message: "bad" }).success).toBe(false);
  });
});
