/**
 * /api/cron/ingest: refresh `subnets` and write one snapshot per subnet.
 *
 * Requires `Authorization: Bearer $CRON_SECRET`.
 *   - Vercel Cron calls it with GET once a day (see vercel.json).
 *   - `scripts/ingest.ts`, curl and GitHub Actions can use POST.
 */

import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cron-auth";
import { HttpError } from "@/lib/data/http";
import { runIngest } from "@/lib/data/ingest";
import { createSupabaseStore } from "@/lib/data/store";
import { taostats, TaostatsSchemaError } from "@/lib/data/taostats";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Four Taostats requests and two writes take a few seconds; retries can take longer. */
export const maxDuration = 60;

async function handle(request: Request): Promise<NextResponse> {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runIngest({
      source: taostats(),
      store: createSupabaseStore(createAdminClient()),
    });
    return NextResponse.json({
      ok: true,
      subnets: result.subnets,
      snapshots: result.snapshots,
      taken_at: result.takenAt,
      duration_ms: result.durationMs,
    });
  } catch (error) {
    // The message names the failing step. It never holds a key: see lib/data/http.ts.
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`[cron/ingest] failed: ${message}`);
    const upstream = error instanceof HttpError || error instanceof TaostatsSchemaError;
    return NextResponse.json({ ok: false, error: message }, { status: upstream ? 502 : 500 });
  }
}

export const GET = handle;
export const POST = handle;
