// Finished runs in Postgres. Only the runner writes them. A coach reads them through an
// active link, from the day it started, and that check is part of the statement.

import type { Db } from "./library";
import type { Feeling, FeedRun, Lap, Outcome, Report } from "./report.ts";
import { totals, type Workout } from "./workout.ts";

type Row = {
  id: string; planned_id: string | null; athlete_id: string; name: string; day: string; workout: Workout; outcome: Outcome;
  effort: number | null; feeling: Feeling | null; pain: string | null; seconds: number | null; km: number | null; climb: number | null;
  heart: number | null; carbs: number | null; stomach: boolean | null; note: string; started_at: Date | string | null; laps: Lap[] | null;
};

const COLUMNS = `r.id, r.planned_id, r.athlete_id, r.day::text as day, r.workout, r.outcome, r.effort, r.feeling, r.pain, r.seconds,
  r.km::float8 as km, r.climb, r.heart, r.carbs, r.stomach, r.note, r.started_at, r.laps,
  coalesce((select f.name from coaching_profiles f where f.athlete_id = r.athlete_id), '') as name`;
const NEWEST = "order by r.day desc, r.created_at desc limit 300";

const run = (r: Row): FeedRun => ({
  id: r.id,
  plannedId: r.planned_id,
  demo: false,
  athlete: { id: r.athlete_id, name: r.name },
  day: r.day,
  workout: r.workout,
  plannedSeconds: totals(r.workout.items).seconds,
  outcome: r.outcome,
  result: r.outcome === "missed" ? null : {
    seconds: r.seconds, km: r.km, climb: r.climb, heart: r.heart, effort: r.effort!, feeling: r.feeling, carbs: r.carbs, stomach: r.stomach,
    start: r.started_at && new Date(r.started_at).toISOString(), laps: r.laps,
  },
  pain: r.pain,
  note: r.note,
});

const SET = `outcome = $3, effort = $4, feeling = $5, pain = $6, seconds = $7, km = $8, carbs = $9, stomach = $10, note = $11,
  started_at = $12, climb = $13, heart = $14, laps = $15::text::jsonb, updated_at = now()`;
const INTO = "outcome, effort, feeling, pain, seconds, km, carbs, stomach, note, started_at, climb, heart, laps";
const VALUES = "$3, $4::int, $5::int, $6, $7::int, $8::numeric, $9::int, $10::boolean, $11, $12::timestamptz, $13::int, $14::int, $15::text::jsonb";
const valuesOf = (athleteId: string, id: string, r: Report) => [
  athleteId, id, r.outcome, r.effort, r.feeling, r.pain, r.seconds, r.km, r.carbs, r.stomach, r.note, r.start, r.climb, r.heart, r.laps && JSON.stringify(r.laps),
];

/** This run from a file is already there, under another workout or none. */
export type Twice = { twice: string };

/** The day the runner already added the run that started then, or null. A minute apart is the same run in another kind of file. */
export async function addedOn(db: Db, athleteId: string, start: string | null, except: string | null = null): Promise<string | null> {
  if (!start) return null;
  const { rows } = await db.query<{ day: string }>(
    `select day::text as day from coaching_runs
      where athlete_id = $1 and started_at between $2::timestamptz - interval '1 minute' and $2::timestamptz + interval '1 minute'
        and ($3::uuid is null or (id <> $3 and planned_id is distinct from $3)) limit 1`,
    [athleteId, start, except],
  );
  return rows[0]?.day ?? null;
}

/** Saves unless the same run is there already, also when two saves meet. */
async function once(db: Db, athleteId: string, id: string, r: Report, save: () => Promise<FeedRun | null>): Promise<FeedRun | Twice | null> {
  const day = await addedOn(db, athleteId, r.start, id);
  if (day) return { twice: day };
  try {
    return await save();
  } catch (e) {
    const other = (e as { code?: string }).code === "23505" ? await addedOn(db, athleteId, r.start, id) : null;
    if (other) return { twice: other };
    throw e;
  }
}

/**
 * Saves what the runner says about a workout planned for them, over what they said before.
 * Null: not theirs, not published, or still ahead. The workout is copied the first time, so
 * a report stays about what was done, and can be changed after the coach removes the workout.
 */
export function saveRun(db: Db, athleteId: string, plannedId: string, r: Report, today: string): Promise<FeedRun | Twice | null> {
  const values = valuesOf(athleteId, plannedId, r);
  return once(db, athleteId, plannedId, r, async () => {
    const { rows: changed } = await db.query<Row>(`update coaching_runs r set ${SET} where r.athlete_id = $1 and r.planned_id = $2 returning ${COLUMNS}`, values);
    if (changed[0]) return run(changed[0]);
    const { rows } = await db.query<Row>(
      `insert into coaching_runs as r (athlete_id, planned_id, day, workout, ${INTO})
       select $1, p.id, p.day, jsonb_build_object('name', p.name, 'notes', p.notes, 'tags', to_jsonb(p.tags), 'items', p.items), ${VALUES}
         from coaching_planned p
        where p.id = $2 and p.athlete_id = $1 and p.kind = 'workout' and p.status = 'published' and p.deleted_at is null and p.day <= $16::date
       on conflict (planned_id) do update set ${SET}
       returning ${COLUMNS}`,
      [...values, today],
    );
    return rows[0] ? run(rows[0]) : null;
  });
}

/** Saves a run from a file that wasn't in the plan. The id comes from the screen, so sending it again changes the same run. */
export function saveExtra(db: Db, athleteId: string, id: string, extra: { day: string; name: string }, r: Report): Promise<FeedRun | Twice | null> {
  return once(db, athleteId, id, r, async () => {
    const { rows } = await db.query<Row>(
      `insert into coaching_runs as r (athlete_id, id, day, workout, ${INTO})
       values ($1, $2, $16::date, jsonb_build_object('name', $17::text, 'notes', '', 'tags', '[]'::jsonb, 'items', '[]'::jsonb), ${VALUES})
       on conflict (id) do update set ${SET}, workout = excluded.workout where r.athlete_id = $1 and r.planned_id is null
       returning ${COLUMNS}`,
      [...valuesOf(athleteId, id, r), extra.day, extra.name],
    );
    return rows[0] ? run(rows[0]) : null;
  });
}

/** Deletes the runner's report for good, by its workout's id, or by its own when nobody planned it. */
export async function removeRun(db: Db, athleteId: string, id: string): Promise<boolean> {
  const { rows } = await db.query(
    "delete from coaching_runs where athlete_id = $1 and (planned_id = $2 or (planned_id is null and id = $2)) returning 1", [athleteId, id],
  );
  return rows.length > 0;
}

/** The runner's own runs, newest first. */
export async function myRuns(db: Db, athleteId: string): Promise<FeedRun[]> {
  const { rows } = await db.query<Row>(`select ${COLUMNS} from coaching_runs r where r.athlete_id = $1 ${NEWEST}`, [athleteId]);
  return rows.map(run);
}

/** The runner's own runs of one day. */
export async function runsOn(db: Db, athleteId: string, day: string): Promise<FeedRun[]> {
  const { rows } = await db.query<Row>(`select ${COLUMNS} from coaching_runs r where r.athlete_id = $1 and r.day = $2::date ${NEWEST}`, [athleteId, day]);
  return rows.map(run);
}

/** Runs of all this coach's runners, or of one, newest first. */
export async function coachRuns(db: Db, coachId: string, athleteId: string | null = null): Promise<FeedRun[]> {
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_runs r
       join coaching_links l on l.athlete_id = r.athlete_id and l.coach_id = $1 and l.ended_at is null
      where ($2::text is null or r.athlete_id = $2) and r.day >= (l.started_at at time zone 'Europe/Belgrade')::date
      ${NEWEST}`,
    [coachId, athleteId],
  );
  return rows.map(run);
}
