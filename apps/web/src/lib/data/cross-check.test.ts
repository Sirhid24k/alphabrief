import { describe, expect, it } from "vitest";

import { chainFixture } from "../../../test/fixtures/chain";
import { fixture } from "../../../test/fixtures/taostats";
import { type ChainResult, type ChainSubnetSummary, chainSubnetSummarySchema } from "./chain";
import { crossCheck } from "./cross-check";
import { mapLatest, type SubnetLatest } from "./taostats-mapping";
import { identitySchema, metricsSchema, poolAggregateSchema, poolSchema } from "./taostats-schemas";

/** SN64 as Taostats reported it on 2026-12-10 (recorded fixture). */
function taostatsChutes(): SubnetLatest {
  const latest = mapLatest({
    pools: fixture("pools").data.map((row) => poolSchema.parse(row)),
    metrics: fixture("metrics").data.map((row) => metricsSchema.parse(row)),
    identities: fixture("identities").data.map((row) => identitySchema.parse(row)),
    aggregates: fixture("pools-aggregate").data.map((row) => poolAggregateSchema.parse(row)),
  });
  return latest[64];
}

/** SN64 as the chain service read it from Finney the same day (recorded fixture). */
function chainChutes(changes: Partial<ChainSubnetSummary> = {}): ChainResult<ChainSubnetSummary> {
  return { status: "ok", data: { ...chainSubnetSummarySchema.parse(chainFixture("summary-sn64")), ...changes } };
}

function withSnapshot(changes: Partial<SubnetLatest["snapshot"]>): SubnetLatest {
  const base = taostatsChutes();
  return { ...base, snapshot: { ...base.snapshot, ...changes } };
}

describe("crossCheck on two real recordings of SN64", () => {
  it("finds Taostats and the chain in agreement", () => {
    expect(crossCheck(taostatsChutes(), chainChutes())).toEqual({
      validators: "match",
      miners: "match",
      owner: "match",
      overall: "match",
      notes: [
        "Validators: Taostats and the chain both show 14.",
        "Miners: Taostats and the chain both show 15.",
        "Owner: Taostats and the chain name the same owner address.",
      ],
    });
  });
});

describe("crossCheck counts", () => {
  it("accepts a difference of one, and says why", () => {
    const result = crossCheck(taostatsChutes(), chainChutes({ validators: 15 }));
    expect(result.validators).toBe("match");
    expect(result.overall).toBe("match");
    expect(result.notes[0]).toBe(
      "Validators: Taostats shows 14 and the chain shows 15. A difference of 1 is expected, because the two were read at different blocks.",
    );
  });

  it("flags a larger difference as a mismatch", () => {
    const result = crossCheck(taostatsChutes(), chainChutes({ validators: 22, miners: 9 }));
    expect(result.validators).toBe("mismatch");
    expect(result.miners).toBe("mismatch");
    expect(result.owner).toBe("match");
    expect(result.overall).toBe("mismatch");
    expect(result.notes.slice(0, 2)).toEqual([
      "Validators: Taostats shows 14 but the chain shows 22.",
      "Miners: Taostats shows 15 but the chain shows 9.",
    ]);
  });

  it("lets the caller set the tolerance", () => {
    const chain = chainChutes({ validators: 17 });
    expect(crossCheck(taostatsChutes(), chain).validators).toBe("mismatch");
    expect(crossCheck(taostatsChutes(), chain, { countTolerance: 3 }).validators).toBe("match");
    expect(crossCheck(taostatsChutes(), chainChutes({ validators: 15 }), { countTolerance: 0 }).validators).toBe(
      "mismatch",
    );
  });

  it("cannot check a count Taostats does not have", () => {
    const result = crossCheck(withSnapshot({ validators: null }), chainChutes());
    expect(result.validators).toBe("unavailable");
    expect(result.miners).toBe("match");
    expect(result.overall).toBe("match");
    expect(result.notes[0]).toBe("Validators: Taostats has no figure; the chain shows 14.");
  });
});

describe("crossCheck owner", () => {
  it("flags a different owner address", () => {
    const result = crossCheck(taostatsChutes(), chainChutes({ owner: "5DifferentOwnerAddress" }));
    expect(result.owner).toBe("mismatch");
    expect(result.overall).toBe("mismatch");
    expect(result.notes[2]).toBe(
      "Owner: Taostats names 5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9 but the chain names 5DifferentOwnerAddress.",
    );
  });

  it("cannot check an owner one side does not have", () => {
    expect(crossCheck(taostatsChutes(), chainChutes({ owner: null })).owner).toBe("unavailable");
  });
});

describe("crossCheck when a source is missing", () => {
  it("is unavailable, with the reason, when the chain service gave no answer", () => {
    const reason = "The chain service did not answer within 10 s. It sleeps when idle and takes about a minute to wake.";
    expect(crossCheck(taostatsChutes(), { status: "unavailable", reason })).toEqual({
      validators: "unavailable",
      miners: "unavailable",
      owner: "unavailable",
      overall: "unavailable",
      notes: [`No chain cross-check: ${reason}`],
    });
  });

  it("is unavailable when Taostats returned nothing", () => {
    const result = crossCheck(null, chainChutes());
    expect(result.overall).toBe("unavailable");
    expect(result.notes).toEqual(["No chain cross-check: Taostats returned nothing to compare against."]);
  });

  it("is a mismatch when Taostats lists a subnet the chain does not have", () => {
    const result = crossCheck(taostatsChutes(), {
      status: "not_found",
      reason: "There is no subnet with netuid 64 on finney.",
    });
    expect(result.overall).toBe("mismatch");
    expect(result.validators).toBe("unavailable");
    expect(result.notes[0]).toMatch(/^Taostats lists this subnet but the chain does not/);
  });

  it("is unavailable when neither source has the subnet", () => {
    const result = crossCheck(null, { status: "not_found", reason: "There is no subnet with netuid 9999 on finney." });
    expect(result.overall).toBe("unavailable");
  });

  it("refuses to compare two different subnets", () => {
    expect(() => crossCheck(taostatsChutes(), chainChutes({ netuid: 13 }))).toThrow(/two different subnets/);
  });
});
