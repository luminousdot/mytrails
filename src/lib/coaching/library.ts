// The coach's workout library in Postgres. Every query is limited to one coach,
// so a wrong or guessed id never reaches another coach's work. Takes the
// database as an argument, which lets `node --test` run it on an in-memory one.

import { isDeepStrictEqual } from "node:util";
import type { Item, Warning, Workout } from "./workout";

export type Db = { query: <T>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> };
export type SavedWorkout = Workout & { id: string; version: number; createdAt: string; lastUsedAt: string | null };

/** What a typed request answered besides the workout. */
export type TypedReply = { assumptions: string[]; warnings: Warning[] };

type Row = {
  id: string; name: string; notes: string; tags: string[]; items: Item[];
  version: number; created_at: Date | string; last_used_at: Date | string | null;
};

const COLUMNS = "id, name, notes, tags, items, version, created_at, last_used_at";
const iso = (d: Date | string) => new Date(d).toISOString();

const saved = (r: Row): SavedWorkout => ({
  id: r.id, name: r.name, notes: r.notes, tags: r.tags, items: r.items,
  version: r.version, createdAt: iso(r.created_at), lastUsedAt: r.last_used_at && iso(r.last_used_at),
});

export async function isCoach(db: Db, userId: string): Promise<boolean> {
  const { rows } = await db.query("select 1 from coaching_coaches where user_id = $1 and status = 'active'", [userId]);
  return rows.length > 0;
}

/** Newest first, without deleted ones. */
export async function listWorkouts(db: Db, coachId: string): Promise<SavedWorkout[]> {
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_workouts where coach_id = $1 and deleted_at is null order by created_at desc, id`,
    [coachId],
  );
  return rows.map(saved);
}

export async function getWorkout(db: Db, coachId: string, id: string): Promise<SavedWorkout | null> {
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_workouts where coach_id = $1 and id = $2 and deleted_at is null`,
    [coachId, id],
  );
  return rows[0] ? saved(rows[0]) : null;
}

/** Saves a workout. The same `requestId` again (a double tap, a retry) returns the one already saved. */
export async function createWorkout(db: Db, coachId: string, w: Workout, requestId: string, reply?: TypedReply): Promise<SavedWorkout> {
  const { rows } = await db.query<Row>(
    `insert into coaching_workouts (coach_id, request_id, name, notes, tags, items, last_request, last_reply)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (coach_id, request_id) do update set request_id = excluded.request_id
     returning ${COLUMNS}`,
    [coachId, requestId, w.name, w.notes, w.tags, JSON.stringify(w.items), reply ? requestId : null, reply ? JSON.stringify(reply) : null],
  );
  return saved(rows[0]);
}

/** The workout and answer of a typed request that already went through, or null. */
export async function findTyped(db: Db, coachId: string, requestId: string): Promise<{ workout: SavedWorkout; reply: TypedReply } | null> {
  const { rows } = await db.query<Row & { last_reply: TypedReply }>(
    `select ${COLUMNS}, last_reply from coaching_workouts where coach_id = $1 and last_request = $2 and deleted_at is null`,
    [coachId, requestId],
  );
  return rows[0] ? { workout: saved(rows[0]), reply: rows[0].last_reply } : null;
}

const content = (w: Workout) => JSON.parse(JSON.stringify([w.name, w.notes, w.tags, w.items])) as unknown;

/** Saves over version `version` only. The same save sent again is fine; "stale" means someone saved a newer one; null means there is no such workout. */
export async function updateWorkout(
  db: Db, coachId: string, id: string, w: Workout, version: number,
  typed?: { requestId: string; reply: TypedReply },
): Promise<SavedWorkout | "stale" | null> {
  const { rows } = await db.query<Row>(
    `update coaching_workouts
     set name = $4, notes = $5, tags = $6, items = $7, version = version + 1, updated_at = now(),
       last_request = $8, last_reply = $9
     where coach_id = $1 and id = $2 and version = $3 and deleted_at is null
     returning ${COLUMNS}`,
    [coachId, id, version, w.name, w.notes, w.tags, JSON.stringify(w.items), typed?.requestId ?? null, typed ? JSON.stringify(typed.reply) : null],
  );
  if (rows[0]) return saved(rows[0]);
  const current = await getWorkout(db, coachId, id);
  if (!current) return null;
  const sentAgain = current.version === version + 1 && isDeepStrictEqual(content(current), content(w));
  return sentAgain ? current : "stale";
}

/** Hides a workout, or brings it back. With a `version`, only that one: "stale" means a newer one exists. False when there is no such workout. */
export async function setDeleted(db: Db, coachId: string, id: string, deleted: boolean, version?: number): Promise<boolean | "stale"> {
  const { rows } = await db.query(
    `update coaching_workouts set deleted_at = case when $3::boolean then now() end
     where coach_id = $1 and id = $2 and ($4::int is null or version = $4) returning id`,
    [coachId, id, deleted, version ?? null],
  );
  if (rows.length) return true;
  return version !== undefined && (await getWorkout(db, coachId, id)) ? "stale" : false;
}

/** Counts one typed workout. False when the day's limit is used up. One statement, so two requests can't both take the last one. */
export async function takeTypingTurn(db: Db, coachId: string, day: string, limit: number): Promise<boolean> {
  const { rows } = await db.query(
    `insert into coaching_typing_use as u (coach_id, day, count) values ($1, $2, 1)
     on conflict (coach_id, day) do update set count = u.count + 1 where u.count < $3
     returning count`,
    [coachId, day, limit],
  );
  return rows.length > 0;
}
