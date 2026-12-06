import "server-only";

import { Pool } from "pg";

const g = globalThis as { __mytrailsPool?: Pool };

/**
 * The Postgres pool (Neon on Vercel), or null when DATABASE_URL is unset and
 * the app keeps its data in files (local development, goblin). One small pool
 * per server instance, shared by accounts and the organiser store.
 */
export function getPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  // pg already treats sslmode=require as verify-full but logs a warning on every
  // cold start (it shows up as an error in Vercel's logs). Saying verify-full
  // keeps the same, stricter behaviour without the noise.
  const connectionString = url.replace(/([?&]sslmode=)(prefer|require|verify-ca)\b/, "$1verify-full");
  g.__mytrailsPool ??= new Pool({ connectionString, max: 3 });
  return g.__mytrailsPool;
}
