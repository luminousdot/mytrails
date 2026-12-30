// A runner's planned training in Postgres: workouts copied from the library,
// rest days and notes. The coach reaches it only through an active link, and
// that check is part of every statement. The runner only ever gets published
// items, and never a private note.

import type { Db } from "./library";
import type { Note, Planned } from "./days";
import type { Item, Workout } from "./workout";

type Pair = { coachId: string; athleteId: string };

type Row = {
  id: string; day: string; kind: Planned["kind"]; status: Planned["status"]; version: number; library_id: string | null;
  name: string; notes: string; tags: string[]; items: Item[] | null; private: boolean;
};

const COLUMNS = "p.id, p.day::text as day, p.kind, p.status, p.version, p.library_id, p.name, p.notes, p.tags, p.items, p.private";
// $1 is the coach, $2 the runner.
const LINKED = "exists (select 1 from coaching_links l where l.coach_id = $1 and l.athlete_id = $2 and l.ended_at is null)";

const planned = (r: Row): Planned => ({
  id: r.id,
  day: r.day,
  kind: r.kind,
  status: r.status,
  version: r.version,
  libraryId: r.library_id,
  workout: r.kind === "workout" ? { name: r.name, notes: r.notes, tags: r.tags, items: r.items ?? [] } : null,
  note: r.kind === "note" ? { title: r.name, text: r.notes, private: r.private } : null,
});

async function linked(db: Db, who: Pair): Promise<boolean> {
  const { rows } = await db.query(`select 1 where ${LINKED}`, [who.coachId, who.athleteId]);
  return rows.length > 0;
}

/** One planned item of this coach's runner, or null. */
export async function getPlanned(db: Db, who: Pair, id: string): Promise<Planned | null> {
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_planned p
      where p.coach_id = $1 and p.athlete_id = $2 and p.id = $3 and p.deleted_at is null and ${LINKED}`,
    [who.coachId, who.athleteId, id],
  );
  return rows[0] ? planned(rows[0]) : null;
}

/** What this coach planned for the runner between two days. Null: not their runner. */
export async function listPlan(db: Db, who: Pair, from: string, to: string): Promise<Planned[] | null> {
  if (!(await linked(db, who))) return null;
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_planned p
      where p.coach_id = $1 and p.athlete_id = $2 and p.day between $3::date and $4::date and p.deleted_at is null and ${LINKED}
      order by p.day, p.created_at, p.id`,
    [who.coachId, who.athleteId, from, to],
  );
  return rows.map(planned);
}

/** What the runner sees: published only, never a private note. */
export async function listTraining(db: Db, athleteId: string, from: string, to: string): Promise<Planned[]> {
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_planned p
      where p.athlete_id = $1 and p.day between $2::date and $3::date
        and p.status = 'published' and not p.private and p.deleted_at is null
      order by p.day, p.created_at, p.id`,
    [athleteId, from, to],
  );
  return rows.map(planned);
}

/**
 * Days where the active coach has planned something not yet published, so the
 * runner can be told it's coming. Only the days: never names, never private notes.
 */
export async function waitingDays(db: Db, athleteId: string, from: string, to: string): Promise<string[]> {
  const { rows } = await db.query<{ day: string }>(
    `select distinct p.day::text as day from coaching_planned p
       join coaching_links l on l.athlete_id = p.athlete_id and l.coach_id = p.coach_id and l.ended_at is null
      where p.athlete_id = $1 and p.day between $2::date and $3::date
        and p.status = 'draft' and not p.private and p.deleted_at is null
      order by day`,
    [athleteId, from, to],
  );
  return rows.map((r) => r.day);
}

// A repeated request returns what it placed the first time, but never for another runner.
const SAME_REQUEST = "on conflict (coach_id, request_id) do update set request_id = excluded.request_id where p.athlete_id = excluded.athlete_id";

/** Copies a library workout onto a day. The same `requestId` again returns the one already placed. */
export async function placeWorkout(db: Db, who: Pair, a: { workoutId: string; day: string; requestId: string }): Promise<Planned | null> {
  const { rows } = await db.query<Row>(
    `with lib as (
       update coaching_workouts set last_used_at = now()
        where coach_id = $1 and id = $3 and deleted_at is null and ${LINKED}
       returning id, name, notes, tags, items
     )
     insert into coaching_planned as p (request_id, coach_id, athlete_id, day, kind, library_id, name, notes, tags, items)
     select $5, $1, $2, $4::date, 'workout', id, name, notes, tags, items from lib
     ${SAME_REQUEST}
     returning ${COLUMNS}`,
    [who.coachId, who.athleteId, a.workoutId, a.day, a.requestId],
  );
  return rows[0] ? planned(rows[0]) : null;
}

/** A rest day. A day that already has one returns that one. */
export async function placeRest(db: Db, who: Pair, a: { day: string; requestId: string }): Promise<Planned | null> {
  const params = [who.coachId, who.athleteId, a.day, a.requestId];
  const { rows } = await db.query<Row>(
    `insert into coaching_planned as p (request_id, coach_id, athlete_id, day, kind)
     select $4, $1, $2, $3::date, 'rest' where ${LINKED}
     on conflict do nothing
     returning ${COLUMNS}`,
    params,
  );
  if (rows[0]) return planned(rows[0]);
  const { rows: found } = await db.query<Row>(
    `select ${COLUMNS} from coaching_planned p
      where p.coach_id = $1 and p.athlete_id = $2 and ${LINKED}
        and (p.request_id = $4 or (p.day = $3::date and p.kind = 'rest' and p.deleted_at is null))
      order by p.request_id = $4 desc limit 1`,
    params,
  );
  return found[0] ? planned(found[0]) : null;
}

export async function placeNote(db: Db, who: Pair, a: { day: string; note: Note; requestId: string }): Promise<Planned | null> {
  const { rows } = await db.query<Row>(
    `insert into coaching_planned as p (request_id, coach_id, athlete_id, day, kind, name, notes, private)
     select $4, $1, $2, $3::date, 'note', $5, $6, $7 where ${LINKED}
     ${SAME_REQUEST}
     returning ${COLUMNS}`,
    [who.coachId, who.athleteId, a.day, a.requestId, a.note.title, a.note.text, a.note.private],
  );
  return rows[0] ? planned(rows[0]) : null;
}

/**
 * After a change matched nothing: "stale" when a newer version exists, null when it's gone.
 * Unlike the library, a repeated save is also "stale": here a move bumps the version
 * too, so equal content doesn't prove it was this save. The route answers 409 with
 * the current one, and the screen can see it already matches.
 */
async function afterMiss(db: Db, who: Pair, id: string) {
  return (await getPlanned(db, who, id)) ? ("stale" as const) : null;
}

/** Changes the note over version `version` only. Making it private takes it back from the runner. */
export async function updateNote(db: Db, who: Pair, id: string, note: Note, version: number): Promise<Planned | "stale" | null> {
  const { rows } = await db.query<Row>(
    `update coaching_planned p
        set name = $5, notes = $6, private = $7, version = version + 1, updated_at = now(),
            status = case when $7 then 'draft' else status end,
            published_at = case when $7 then null else published_at end
      where p.coach_id = $1 and p.athlete_id = $2 and p.id = $3 and p.version = $4 and p.kind = 'note'
        and p.deleted_at is null and ${LINKED}
      returning ${COLUMNS}`,
    [who.coachId, who.athleteId, id, version, note.title, note.text, note.private],
  );
  if (rows[0]) return planned(rows[0]);
  return afterMiss(db, who, id);
}

/** Changes the planned workout over version `version` only. A published one stays published. */
export async function updatePlanned(db: Db, who: Pair, id: string, w: Workout, version: number): Promise<Planned | "stale" | null> {
  const { rows } = await db.query<Row>(
    `update coaching_planned p
        set name = $5, notes = $6, tags = $7, items = $8, version = version + 1, updated_at = now()
      where p.coach_id = $1 and p.athlete_id = $2 and p.id = $3 and p.version = $4 and p.kind = 'workout'
        and p.deleted_at is null and ${LINKED}
      returning ${COLUMNS}`,
    [who.coachId, who.athleteId, id, version, w.name, w.notes, w.tags, JSON.stringify(w.items)],
  );
  if (rows[0]) return planned(rows[0]);
  return afterMiss(db, who, id);
}

/** Moves it to another day, over version `version` only. */
export async function movePlanned(db: Db, who: Pair, id: string, day: string, version: number): Promise<Planned | "stale" | null> {
  try {
    const { rows } = await db.query<Row>(
      `update coaching_planned p set day = $5::date, version = version + 1, updated_at = now()
        where p.coach_id = $1 and p.athlete_id = $2 and p.id = $3 and p.version = $4 and p.deleted_at is null and ${LINKED}
        returning ${COLUMNS}`,
      [who.coachId, who.athleteId, id, version, day],
    );
    if (rows[0]) return planned(rows[0]);
  } catch (e) {
    // A rest moved onto a day that already has one.
    if ((e as { code?: string }).code !== "23505") throw e;
  }
  return afterMiss(db, who, id);
}

/**
 * Removes it, or brings it back. With a `version`, only that one: "stale" means
 * a newer one exists. False when there is nothing to change, or a rest can't
 * come back because the day has a new one.
 */
export async function setRemoved(db: Db, who: Pair, id: string, removed: boolean, version?: number): Promise<boolean | "stale"> {
  try {
    const { rows } = await db.query(
      `update coaching_planned p set deleted_at = case when $4::boolean then now() end, updated_at = now()
        where p.coach_id = $1 and p.athlete_id = $2 and p.id = $3 and ($5::int is null or p.version = $5) and ${LINKED}
        returning 1`,
      [who.coachId, who.athleteId, id, removed, version ?? null],
    );
    if (rows.length) return true;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return false;
    throw e;
  }
  return version !== undefined && (await getPlanned(db, who, id)) ? "stale" : false;
}

/** Publishes only the versions the coach was looking at, never a private note. Returns the ones it published. */
export async function publish(db: Db, who: Pair, items: { id: string; version: number }[]): Promise<Planned[] | null> {
  if (!(await linked(db, who))) return null;
  const { rows } = await db.query<Row>(
    `update coaching_planned p set status = 'published', published_at = now(), version = p.version + 1
       from jsonb_to_recordset($3::jsonb) as x(id uuid, version int)
      where p.id = x.id and p.version = x.version and p.coach_id = $1 and p.athlete_id = $2
        and p.status = 'draft' and not p.private and p.deleted_at is null and ${LINKED}
      returning ${COLUMNS}`,
    [who.coachId, who.athleteId, JSON.stringify(items)],
  );
  return rows.map(planned);
}

/** Everything the runner may take with them. Never drafts or private notes. Null if there is nothing. */
export async function exportAthlete(db: Db, athleteId: string): Promise<object | null> {
  const one = async <T>(sql: string) => (await db.query<T>(sql, [athleteId])).rows;
  const [profile] = await one<object>("select name, hours, days, injuries, updated_at from coaching_profiles where athlete_id = $1");
  const races = await one<object>(
    "select race_id, name, day::text as day, km::float8 as km, climb, note, main from coaching_races where athlete_id = $1 order by day",
  );
  const coaching = await one<object>(
    `select c.name as coach, l.started_at, l.ended_at, l.ended_by, l.consent_version, l.consented_at, l.adult_confirmed_at,
            l.ai_consented_at
       from coaching_links l left join coaching_coaches c on c.user_id = l.coach_id
      where l.athlete_id = $1 order by l.started_at`,
  );
  if (!profile && !coaching.length) return null;
  const training = (
    await db.query<Row>(
      `select ${COLUMNS} from coaching_planned p
        where p.athlete_id = $1 and p.status = 'published' and not p.private and p.deleted_at is null
        order by p.day, p.created_at`,
      [athleteId],
    )
  ).rows.map(planned).map(({ day, kind, workout, note }) => ({ day, kind, workout, note }));
  const runs = await one<object>(
    `select day::text as day, workout, outcome, effort, feeling, pain, seconds, km::float8 as km, climb, heart, carbs, stomach, note, started_at, laps, created_at, updated_at
       from coaching_runs where athlete_id = $1 order by day, created_at`,
  );
  const messages = await one<object>(
    `select case when m.author = 'coach' then c.name else 'me' end as from, m.text, m.created_at,
            (select r.workout->>'name' from coaching_runs r where r.id = m.run_id) as about
       from coaching_messages m left join coaching_coaches c on c.user_id = m.coach_id where m.athlete_id = $1 order by m.seq`,
  );
  const reactions = await one<object>(
    `select r.day::text as day, r.workout->>'name' as run, x.reaction,
            case when x.person_id = $1 then 'me' else (select c.name from coaching_coaches c where c.user_id = x.person_id) end as from
       from coaching_reactions x join coaching_runs r on r.id = x.run_id where r.athlete_id = $1 order by r.day, x.created_at`,
  );
  return { profile: profile ?? null, races, coaching, training, runs, messages, reactions };
}

/** Removes everything coaching holds about the runner, in one statement. The mytrail.run account stays. */
export async function deleteAthlete(db: Db, athleteId: string): Promise<boolean> {
  await db.query(
    // Reactions go with the runs. The email choice stays for someone who also coaches.
    `with m as (delete from coaching_messages where athlete_id = $1),
          n as (delete from coaching_reads where athlete_id = $1),
          o as (delete from coaching_mail_off where person_id = $1 and not exists (select 1 from coaching_coaches where user_id = $1)),
          r as (delete from coaching_runs where athlete_id = $1),
          a as (delete from coaching_planned where athlete_id = $1),
          b as (delete from coaching_races where athlete_id = $1),
          c as (delete from coaching_profiles where athlete_id = $1),
          d as (delete from coaching_links where athlete_id = $1),
          e as (update coaching_invites set used_by = null where used_by = $1)
     select 1`,
    [athleteId],
  );
  return true;
}
