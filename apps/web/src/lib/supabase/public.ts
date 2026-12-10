/**
 * Supabase client with the publishable (anon) key, for reading public data in
 * server components and route handlers.
 *
 * It sees only what row level security lets anyone see: `subnets`,
 * `snapshots`, public `reports` and the usage aggregate views. Pages that only
 * read use this, not the service role client in `admin.ts`, so a bug in a read
 * path cannot touch private rows.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** How long Next.js may reuse a database answer, in seconds (CLAUDE.md rule 6). */
export const PUBLIC_DATA_REVALIDATE_SECONDS = 600;

/** `next` is Next.js's extension to `fetch`; outside Next.js (tests, scripts) it is ignored. */
type NextRequestInit = RequestInit & { next?: { revalidate?: number } };

const cachedFetch: typeof fetch = (input, init) => {
  const options: NextRequestInit = { ...init, next: { revalidate: PUBLIC_DATA_REVALIDATE_SECONDS } };
  return fetch(input, options);
};

/** Null when the two public Supabase variables are not set. */
export function createPublicClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: cachedFetch },
  });
}
