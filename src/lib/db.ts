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
  g.__mytrailsPool ??= new Pool({ connectionString: url, max: 3 });
  return g.__mytrailsPool;
}
