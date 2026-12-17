import "server-only";

import { getSession } from "../auth/session";
import { getPool } from "../db";
import { isCoach, type Db } from "./library";

/** Coaching is off unless COACHING_ENABLED=1, and it needs the database. */
export const coachingEnabled = () => process.env.COACHING_ENABLED === "1" && !!process.env.DATABASE_URL;

export type Access =
  | { kind: "off" }
  | { kind: "signed-out" }
  | { kind: "not-coach" }
  | { kind: "coach"; userId: string; db: Db };

/** Who is asking. Reads the request's cookies, so in pages call it inside a Suspense boundary. */
export async function getAccess(): Promise<Access> {
  const pool = getPool();
  if (!coachingEnabled() || !pool) return { kind: "off" };
  const session = await getSession();
  if (!session) return { kind: "signed-out" };
  const db: Db = {
    query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as T[] }),
  };
  return (await isCoach(db, session.user.id)) ? { kind: "coach", userId: session.user.id, db } : { kind: "not-coach" };
}

export const problem = (status: number, error: string, extra?: object) => Response.json({ error, ...extra }, { status });

/** For API routes: the coach, or the response to send back. */
export async function coachOr(): Promise<{ coach: { userId: string; db: Db } } | { response: Response }> {
  const access = await getAccess();
  if (access.kind === "coach") return { coach: access };
  if (access.kind === "off") return { response: problem(404, "not found") };
  if (access.kind === "signed-out") return { response: problem(401, "signed out") };
  return { response: problem(403, "not a coach") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (x: unknown): x is string => typeof x === "string" && UUID.test(x);

/** The request's JSON object, or an empty one when it isn't one. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}
