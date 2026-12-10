/**
 * Guard for /api/cron/* routes: the caller must send
 * `Authorization: Bearer $CRON_SECRET`. Vercel Cron sends that header itself
 * when the project has a CRON_SECRET variable; scripts and GitHub Actions
 * send it by hand.
 */

import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * True only when `authorization` is exactly `Bearer <secret>`.
 * An unset or empty secret authorizes nobody, so a missing variable can never
 * open the route. Both sides are hashed first so the comparison takes the
 * same time whatever the lengths are.
 */
export function isAuthorizedCron(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || !authorization) return false;
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
