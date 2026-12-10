// Prints one fresh random secret to the terminal.
//
//   node scripts/generate-secret.mjs
//
// Nothing is saved: copy the value by hand into apps/web/.env.local.
// Use it for CRON_SECRET now, and run it again later for TELEGRAM_WEBHOOK_SECRET
// (each variable gets its own secret).

import { randomBytes } from "node:crypto";

// 32 random bytes as 64 hex characters: 256 bits, and only 0-9 and a-f,
// so it is safe in an .env file, an HTTP header and a URL.
const secret = randomBytes(32).toString("hex");

console.log("");
console.log("Your new secret (64 characters):");
console.log("");
console.log(`  ${secret}`);
console.log("");
console.log("Paste it into apps/web/.env.local as:");
console.log("");
console.log(`  CRON_SECRET=${secret}`);
console.log("");
console.log("It is not saved anywhere. Run this again for a different one.");
console.log("");
