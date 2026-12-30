// Finished runs in Postgres. Only the runner writes them. A coach reads them through an
// active link, from the day it started, and that check is part of the statement.

import type { Db } from "./library";
import type { Feeling, FeedRun, Outcome, Report } from "./report.ts";
import { totals, type Workout } from "./workout.ts";

type Row = {
  id: string; planned_id: string | null; athlete_id: string; name: string; day: string; workout: Workout; outcome: Outcome;
  effort: number | null; feeling: Feeling | null; pain: string | null; seconds: number | null; km: number | null; climb: number | null;
  heart: number | null; carbs: number | null; stomach: boolean | null; note: string;
};

const COLUMNS = `r.id, r.planned_id, r.athlete_id, r.day::text as day, r.workout, r.outcome, r.effort, r.feeling, r.pain, r.seconds,
  r.km::float8 as km, r.climb, r.heart, r.carbs, r.stomach, r.note,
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
  },
  pain: r.pain,
  note: r.note,
});

/**
 * Saves what the runner says about a workout planned for them, over what they said before.
 * Null: not theirs, not published, or still ahead. The workout is copied the first time, so
 * a report stays about what was done, and can be changed after the coach removes the workout.
 */
export async function saveRun(db: Db, athleteId: string, plannedId: string, r: Report, today: string): Promise<FeedRun | null> {
  const values = [athleteId, plannedId, r.outcome, r.effort, r.feeling, r.pain, r.seconds, r.km, r.carbs, r.stomach, r.note];
  const set = `outcome = $3, effort = $4, feeling = $5, pain = $6, seconds = $7, km = $8, carbs = $9, stomach = $10, note = $11, updated_at = now()`;
  const { rows: changed } = await db.query<Row>(
    `update coaching_runs r set ${set} where r.athlete_id = $1 and r.planned_id = $2 returning ${COLUMNS}`, values,
  );
  if (changed[0]) return run(changed[0]);
  const { rows } = await db.query<Row>(
    `insert into coaching_runs as r (athlete_id, planned_id, day, workout, outcome, effort, feeling, pain, seconds, km, carbs, stomach, note)
     select $1, p.id, p.day, jsonb_build_object('name', p.name, 'notes', p.notes, 'tags', to_jsonb(p.tags), 'items', p.items),
            $3, $4::int, $5::int, $6, $7::int, $8::numeric, $9::int, $10::boolean, $11
       from coaching_planned p
      where p.id = $2 and p.athlete_id = $1 and p.kind = 'workout' and p.status = 'published' and p.deleted_at is null and p.day <= $12::date
     on conflict (planned_id) do update set ${set}
     returning ${COLUMNS}`,
    [...values, today],
  );
  return rows[0] ? run(rows[0]) : null;
}

/** Deletes the runner's report for good. */
export async function removeRun(db: Db, athleteId: string, plannedId: string): Promise<boolean> {
  const { rows } = await db.query("delete from coaching_runs where athlete_id = $1 and planned_id = $2 returning 1", [athleteId, plannedId]);
  return rows.length > 0;
}

/** The runner's own runs, newest first. */
export async function myRuns(db: Db, athleteId: string): Promise<FeedRun[]> {
  const { rows } = await db.query<Row>(`select ${COLUMNS} from coaching_runs r where r.athlete_id = $1 ${NEWEST}`, [athleteId]);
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
