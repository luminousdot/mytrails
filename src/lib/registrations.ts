import "server-only";

import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getPool } from "./db";
import { registrationStatus } from "./registration-config";
import type { Race } from "./types";

const schema = [
  `create table if not exists race_registrations (
    race_id text not null, course_id text not null, user_id text not null,
    name text not null, email text not null, registered_at text not null,
    primary key (race_id, course_id, user_id)
  )`,
  `create index if not exists race_registrations_user on race_registrations (user_id)`,
  `create table if not exists race_registration_controls (race_id text primary key)`,
];

export type Entry = {
  race_id: string;
  course_id: string;
  user_id: string;
  name: string;
  email: string;
  registered_at: string;
};

type Query = <T = Record<string, unknown>>(sql: string, params?: string[]) => Promise<T[]>;
let sqlite: DatabaseSync | undefined;
let ready: Promise<unknown> | undefined;

function localDatabase() {
  if (!sqlite) {
    const dir = path.join(process.cwd(), "data", "db");
    mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(path.join(dir, "registrations.sqlite"));
    db.exec("pragma busy_timeout = 5000");
    for (const sql of schema) db.exec(sql);
    sqlite = db;
  }
  return sqlite;
}

async function postgresReady() {
  const pool = getPool()!;
  ready ??= (async () => {
    for (const sql of schema) await pool.query(sql);
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  await ready;
  return pool;
}

const localQuery = (db: DatabaseSync): Query => async (sql, params = []) => {
  const values: string[] = [];
  const positional = sql.replace(/\$(\d+)/g, (_, index: string) => {
    values.push(params[Number(index) - 1]);
    return "?";
  });
  return db.prepare(positional).all(...values) as never[];
};

const query: Query = async (sql, params = []) => {
  if (!getPool()) return localQuery(localDatabase())(sql, params);
  const result = await (await postgresReady()).query(sql, params);
  return result.rows;
};

// Serialize registration and organizer changes for one race. A private SQLite
// connection lets concurrent reads avoid seeing a local write before commit.
async function change<T>(raceId: string, run: (db: Query) => Promise<T>): Promise<T> {
  const pool = getPool();
  if (pool) {
    const client = await (await postgresReady()).connect();
    try {
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock(hashtext($1))", [raceId]);
      const result = await run(async (sql, params) => (await client.query(sql, params)).rows);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  localDatabase();
  // Queue local writes so synchronous SQLite does not wait on this process's own lock.
  const pending = localWrites.then(async () => {
    const db = new DatabaseSync(path.join(process.cwd(), "data", "db", "registrations.sqlite"));
    db.exec("pragma busy_timeout = 5000");
    try {
      db.exec("begin immediate");
      try {
        const result = await run(localQuery(db));
        db.exec("commit");
        return result;
      } catch (error) {
        db.exec("rollback");
        throw error;
      }
    } finally {
      db.close();
    }
  });
  localWrites = pending.then(() => undefined, () => undefined);
  return pending;
}
let localWrites = Promise.resolve();

async function paused(raceId: string, db: Query = query) {
  return (await db("select race_id from race_registration_controls where race_id = $1", [raceId])).length > 0;
}

export async function registrationSnapshot(raceId: string) {
  const counts = await query<{ course_id: string; total: string | number }>(
    "select course_id, count(*) as total from race_registrations where race_id = $1 group by course_id", [raceId],
  );
  return { paused: await paused(raceId), counts: Object.fromEntries(counts.map((r) => [r.course_id, Number(r.total)])) };
}

export function entriesForRunner(userId: string) {
  return query<Entry>("select * from race_registrations where user_id = $1 order by registered_at desc", [userId]);
}

export function entriesForRace(raceId: string) {
  return query<Entry>("select * from race_registrations where race_id = $1 order by registered_at", [raceId]);
}

export async function registerRunner(race: Race, courseId: string, runner: { id: string; name: string; email: string }) {
  const settings = race.registration;
  const course = settings?.courses.find((item) => item.id === courseId);
  if (!settings || !course) return "closed";
  return change(race.id, async (db) => {
    const args = [race.id, courseId, runner.id];
    // One entry per runner per race: switching courses means cancelling first.
    if ((await db("select user_id from race_registrations where race_id = $1 and user_id = $2", [race.id, runner.id])).length)
      return "already";
    const [total] = await db<{ total: string | number }>(
      "select count(*) as total from race_registrations where race_id = $1 and course_id = $2", args.slice(0, 2),
    );
    if (await paused(race.id, db) || registrationStatus(settings) !== "open") return "closed";
    if (course.capacity !== null && Number(total.total) >= course.capacity) return "full";
    await db(
      "insert into race_registrations (race_id, course_id, user_id, name, email, registered_at) values ($1, $2, $3, $4, $5, $6)",
      [...args, runner.name, runner.email, new Date().toISOString()],
    );
    return "registered";
  });
}

export function cancelEntry(raceId: string, courseId: string, userId: string) {
  return change(raceId, (db) => db(
    "delete from race_registrations where race_id = $1 and course_id = $2 and user_id = $3", [raceId, courseId, userId],
  ));
}

/** Drops every entry and the pause flag of a race, for when the race itself is deleted. */
export function removeRaceRegistrations(raceId: string) {
  return change(raceId, async (db) => {
    await db("delete from race_registrations where race_id = $1", [raceId]);
    await db("delete from race_registration_controls where race_id = $1", [raceId]);
  });
}

export function setRegistrationPaused(raceId: string, pause: boolean) {
  return change(raceId, (db) => db(pause
    ? "insert into race_registration_controls (race_id) values ($1) on conflict do nothing"
    : "delete from race_registration_controls where race_id = $1", [raceId]));
}
