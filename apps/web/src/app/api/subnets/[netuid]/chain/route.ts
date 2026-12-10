/**
 * GET /api/subnets/{netuid}/chain: the chain cross-check for one subnet.
 *
 * The subnet page is rendered ahead of time and cached, but the chain service
 * sleeps when idle and can take a minute to wake. So the page does not wait
 * for it: the Chain cross-check card asks this route after the page is on
 * screen, and asks again while the service wakes.
 *
 * Public and read-only. It answers 200 whenever it can say something, also
 * when the chain service is down: the body then carries `unavailable` and the
 * reason (CLAUDE.md rule 4). Only a malformed netuid is an error.
 */

import { NextResponse } from "next/server";

import { createChainClient } from "@/lib/data/chain";
import { buildChainCheck } from "@/lib/data/chain-check";
import { loadSubnetDetail, parseNetuid } from "@/lib/data/queries";

export const runtime = "nodejs";
/** The chain read is cut off at 8 s, so the whole answer fits a 10 s serverless limit with room to spare. */
export const maxDuration = 15;

const CHAIN_TIMEOUT_MS = 8_000;

/** One client per server instance, so its 5-minute cache is shared between requests. */
const chainClient = createChainClient({ timeoutMs: CHAIN_TIMEOUT_MS });

export async function GET(_request: Request, context: { params: Promise<{ netuid: string }> }): Promise<NextResponse> {
  const { netuid: segment } = await context.params;
  const netuid = parseNetuid(segment);
  if (netuid === null) {
    return NextResponse.json(
      { error: "invalid_netuid", reason: "The netuid must be a whole number from 0 to 65535." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [stored, chain] = await Promise.all([loadSubnetDetail(netuid), chainClient.getSubnetSummary(netuid)]);
  const payload = buildChainCheck(netuid, stored.status === "ok" ? stored.data : null, chain, new Date());

  return NextResponse.json(payload, {
    headers: {
      // A good answer may be reused for as long as the chain service itself caches it.
      // Anything else must be asked again, or a sleeping service would look down for minutes.
      "Cache-Control": chain.status === "ok" ? "public, s-maxage=300, stale-while-revalidate=600" : "no-store",
    },
  });
}
