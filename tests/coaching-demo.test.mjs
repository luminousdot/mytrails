// The five demo runners (src/lib/coaching/demo.ts), on an in-memory Postgres. Run: npm test
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { addDays, isDay } from "../src/lib/coaching/days.ts";
import { DEMO_RUNNERS, addDemoRunners, demoPlan } from "../src/lib/coaching/demo.ts";
import * as P from "../src/lib/coaching/people.ts";
import { listPlan, listTraining } from "../src/lib/coaching/plan.ts";
import { cleanProfile } from "../src/lib/coaching/person.ts";
import { sanitizeWorkout } from "../src/lib/coaching/workout.ts";

const dir = new URL("../db/coaching/", import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
const today = "2026-12-23";
let db;
before(async () => {
  db = new PGlite();
  await db.exec(sql);
  await db.exec("insert into coaching_coaches (user_id, name) values ('z', 'Željko'), ('y', 'Jovana')");
});

test("every demo runner is something the app itself would accept, on any weekday", () => {
  for (const r of DEMO_RUNNERS) {
    assert.deepEqual(cleanProfile(r.profile), r.profile);
    for (let i = 0; i < 7; i++)
      for (const e of demoPlan(r, addDays(today, i))) {
        assert.ok(isDay(e.day));
        if (e.kind === "workout") assert.deepEqual(sanitizeWorkout(e.workout), e.workout, `${r.profile.name}: ${e.workout.name}`);
      }
  }
});

test("five runners with a month behind them, for this coach only, once", async () => {
  assert.equal((await addDemoRunners(db, "z", today)).added.length, 5);
  const again = await addDemoRunners(db, "z", today);
  assert.deepEqual([again.added.length, again.kept.length], [0, 5]);
  const runners = await P.listAthletes(db, "z");
  assert.equal(runners.length, 5);
  assert.equal((await P.listAthletes(db, "y")).length, 0);
  for (const r of runners) {
    assert.equal(r.demo, true);
    const month = await listPlan(db, { coachId: "z", athleteId: r.id }, addDays(today, -30), today);
    assert.ok(month.filter((e) => e.kind === "workout").length >= 8, r.profile.name);
    assert.ok(month.every((e) => e.status === "published" || e.note?.private), "the past is published");
    assert.ok((await listTraining(db, r.id, "2026-01-01", "2027-12-31")).every((e) => !e.note?.private));
  }
});

test("ending coaching with one leaves nothing behind", async () => {
  const [r] = await P.listAthletes(db, "z");
  await P.endCoaching(db, { coachId: "z", athleteId: r.id });
  for (const t of ["planned", "races", "profiles", "links"])
    assert.equal((await db.query(`select 1 from coaching_${t} where athlete_id = $1`, [r.id])).rows.length, 0, t);
});
