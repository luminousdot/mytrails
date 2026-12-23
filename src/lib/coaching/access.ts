import "server-only";

import { cache } from "react";
import { getSession } from "../auth/session";
import { getPool } from "../db";
import { addApprovedCoach, approvedCoachName } from "./approved";
import { isCoach, type Db } from "./library";

/** Coaching is off unless COACHING_ENABLED=1, and it needs the database. */
export const coachingEnabled = () => process.env.COACHING_ENABLED === "1" && !!process.env.DATABASE_URL;

/** One person can be both a coach and a runner, so these are two flags. `athlete` means they have a profile. */
export type Access =
  | { kind: "off" }
  | { kind: "signed-out" }
  | { kind: "in"; userId: string; email: string; db: Db; coach: boolean; athlete: boolean };

/** False for the placeholder address a Strava sign-in gets. */
export const realEmail = (email: string) => !email.toLowerCase().endsWith("@users.mytrails.invalid");

/** The database, for what anyone may see (an invite's coach name). Null when coaching is off. */
export function coachingDb(): Db | null {
  const pool = getPool();
  if (!coachingEnabled() || !pool) return null;
  return { query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as T[] }) };
}

/**
 * Who is asking, once per request. Reads the request's cookies, so in pages call it
 * inside a Suspense boundary.
 */
export const getAccess = cache(async (): Promise<Access> => {
  const db = coachingDb();
  if (!db) return { kind: "off" };
  const session = await getSession();
  if (!session) return { kind: "signed-out" };
  const userId = session.user.id;
  const [active, { rows }] = await Promise.all([
    isCoach(db, userId),
    db.query("select 1 from coaching_profiles where athlete_id = $1", [userId]),
  ]);
  // Someone approved by email becomes a coach on their first visit, once the address is proven theirs.
  const approved = !active && session.user.emailVerified ? approvedCoachName(session.user.email) : null;
  // Asked again when nothing was added: another request of the same visit may have just done it.
  const coach = active || (!!approved && (await addApprovedCoach(db, userId, approved) || await isCoach(db, userId)));
  return { kind: "in", userId, email: session.user.email, db, coach, athlete: rows.length > 0 };
});

export const problem = (status: number, error: string, extra?: object) => Response.json({ error, ...extra }, { status });

type Person = { userId: string; email: string; db: Db };

/** For API routes: anyone signed in, or the response to send back. */
export async function signedInOr(): Promise<{ user: Person } | { response: Response }> {
  const access = await getAccess();
  if (access.kind === "off") return { response: problem(404, "not found") };
  if (access.kind === "signed-out") return { response: problem(401, "signed out") };
  return { user: access };
}

/** For API routes: the coach, or the response to send back. */
export async function coachOr(): Promise<{ coach: { userId: string; db: Db } } | { response: Response }> {
  const access = await getAccess();
  if (access.kind === "off") return { response: problem(404, "not found") };
  if (access.kind === "signed-out") return { response: problem(401, "signed out") };
  return access.coach ? { coach: access } : { response: problem(403, "not a coach") };
}

/** For API routes: a runner who has joined at some point, or the response to send back. */
export async function athleteOr(): Promise<{ athlete: { userId: string; db: Db } } | { response: Response }> {
  const access = await getAccess();
  if (access.kind === "off") return { response: problem(404, "not found") };
  if (access.kind === "signed-out") return { response: problem(401, "signed out") };
  return access.athlete ? { athlete: access } : { response: problem(404, "not joined") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (x: unknown): x is string => typeof x === "string" && UUID.test(x);

/** A runner's id: an account id, or "demo:<uuid>" for a demo runner. */
export const isPersonId = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9_:-]{1,80}$/.test(x);

/** The request's JSON object, or an empty one when it isn't one. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}
