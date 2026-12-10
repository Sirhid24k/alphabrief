import { describe, expect, it } from "vitest";

import { chainFixture } from "../../../test/fixtures/chain";
import { type ChainResult, type ChainSubnetSummary, chainSubnetSummarySchema } from "./chain";
import { buildChainCheck } from "./chain-check";
import type { SubnetDetail } from "./explorer";

const OWNER = "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9";

/** SN64 as the chain service read it from Finney (recorded fixture). */
function chainChutes(changes: Partial<ChainSubnetSummary> = {}): ChainResult<ChainSubnetSummary> {
  return { status: "ok", data: { ...chainSubnetSummarySchema.parse(chainFixture("summary-sn64")), ...changes } };
}

function stored(
  counts: SubnetDetail["counts"] = { validators: 14, miners: 15, takenAt: "2026-12-10T00:55:00+00:00" },
): Pick<SubnetDetail, "subnet" | "counts"> {
  return {
    subnet: {
      netuid: 64,
      name: "Chutes",
      symbol: "ش",
      owner_ss58: OWNER,
      registered_at: "2024-12-21T16:53:12+00:00",
      github_url: null,
      website: null,
      x_handle: null,
      category: null,
    },
    counts,
  };
}

const SOON_AFTER = new Date("2026-12-10T01:25:00Z");
const HALF_A_DAY_LATER = new Date("2026-12-10T12:55:00Z");

describe("buildChainCheck", () => {
  it("reports a match when the stored Taostats counts and the chain agree", () => {
    const payload = buildChainCheck(64, stored(), chainChutes(), SOON_AFTER);

    expect(payload.netuid).toBe(64);
    expect(payload.taostats).toEqual({ validators: 14, miners: 15, owner: OWNER, takenAt: "2026-12-10T00:55:00+00:00" });
    expect(payload.check).toMatchObject({ validators: "match", miners: "match", owner: "match", overall: "match" });
    expect(payload.taostatsAgeHours).toBe(0.5);
    expect(payload.caveat).toBeNull();
    expect(payload.checkedAt).toBe("2026-12-10T01:25:00.000Z");
  });

  it("raises no concentration flag for SN64, whose indexes are under 0.25", () => {
    expect(buildChainCheck(64, stored(), chainChutes(), SOON_AFTER).flags).toEqual([]);
  });

  it("raises the concentration flags from the chain's own indexes", () => {
    // SN75 on Dec 10: 64 miners earn incentive, and one hotkey takes almost all of it.
    const payload = buildChainCheck(64, stored(), chainChutes({ hhi_stake: 0.31, hhi_incentive: 0.996 }), SOON_AFTER);
    expect(payload.flags.map((flag) => flag.key)).toEqual(["stake_concentration", "incentive_concentration"]);
  });

  it("reports a mismatch without a caveat when the two readings are close in time", () => {
    const payload = buildChainCheck(64, stored(), chainChutes({ validators: 20 }), SOON_AFTER);
    expect(payload.check.validators).toBe("mismatch");
    expect(payload.check.overall).toBe("mismatch");
    expect(payload.caveat).toBeNull();
  });

  it("adds a caveat to a count mismatch when the Taostats reading is hours old", () => {
    const payload = buildChainCheck(64, stored(), chainChutes({ miners: 21 }), HALF_A_DAY_LATER);
    expect(payload.check.miners).toBe("mismatch");
    expect(payload.taostatsAgeHours).toBe(12);
    expect(payload.caveat).toBe(
      "The Taostats counts were read 12 hours before the chain was. Counts can change every epoch (about 72 minutes), so part of this difference may be time, not disagreement.",
    );
  });

  it("adds no caveat when old readings still agree, or when only the owner differs", () => {
    expect(buildChainCheck(64, stored(), chainChutes(), HALF_A_DAY_LATER).caveat).toBeNull();

    const otherOwner = buildChainCheck(64, stored(), chainChutes({ owner: "5SomeoneElse" }), HALF_A_DAY_LATER);
    expect(otherOwner.check.owner).toBe("mismatch");
    expect(otherOwner.caveat).toBeNull();
  });

  it("still compares the owner when no stored snapshot has counts", () => {
    const payload = buildChainCheck(64, stored(null), chainChutes(), SOON_AFTER);
    expect(payload.taostats).toEqual({ validators: null, miners: null, owner: OWNER, takenAt: null });
    expect(payload.check).toMatchObject({ validators: "unavailable", miners: "unavailable", owner: "match", overall: "match" });
    expect(payload.taostatsAgeHours).toBeNull();
  });

  it("says the check is unavailable, with the reason, when the chain service gave no answer", () => {
    const payload = buildChainCheck(
      64,
      stored(),
      { status: "unavailable", reason: "The chain service did not answer within 8 s." },
      SOON_AFTER,
    );
    expect(payload.check.overall).toBe("unavailable");
    expect(payload.check.notes).toEqual(["No chain cross-check: The chain service did not answer within 8 s."]);
    expect(payload.flags).toEqual([]);
    // The Taostats side is still reported, so the card can show it.
    expect(payload.taostats?.validators).toBe(14);
  });

  it("treats a subnet Taostats has and the chain does not as a mismatch", () => {
    const payload = buildChainCheck(64, stored(), { status: "not_found", reason: "Subnet 64 does not exist." }, SOON_AFTER);
    expect(payload.check.overall).toBe("mismatch");
    expect(payload.flags).toEqual([]);
  });

  it("has nothing to compare when nothing is stored for the subnet", () => {
    const payload = buildChainCheck(64, null, chainChutes(), SOON_AFTER);
    expect(payload.taostats).toBeNull();
    expect(payload.check.overall).toBe("unavailable");
    // The chain figures still raise their own flags.
    expect(buildChainCheck(64, null, chainChutes({ hhi_stake: 0.4 }), SOON_AFTER).flags).toHaveLength(1);
  });

  it("never reports a negative age when the clocks disagree", () => {
    const before = new Date("2026-12-10T00:50:00Z");
    expect(buildChainCheck(64, stored(), chainChutes(), before).taostatsAgeHours).toBe(0);
  });
});
