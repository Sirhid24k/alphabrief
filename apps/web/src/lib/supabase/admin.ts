/**
 * Supabase client with the service role (secret) key. It bypasses row level
 * security, so it is for server-side code only: route handlers, cron jobs and
 * scripts. Never import it from a client component.
 *
 * The key is read from the environment and is not a NEXT_PUBLIC_ variable, so
 * Next.js never ships it to the browser.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
