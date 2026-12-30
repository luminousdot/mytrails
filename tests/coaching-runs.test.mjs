// What runners report (src/lib/coaching/runs.ts and report.ts), run on an in-memory Postgres. Run: npm test
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as L from "../src/lib/coaching/library.ts";
import * as P from "../src/lib/coaching/people.ts";
import * as N from "../src/lib/coaching/plan.ts";
import * as R from "../src/lib/coaching/runs.ts";
import { asksFuel, bestMatch, cleanReport, reportOf } from "../src/lib/coaching/report.ts";

const dir = new URL("../db/coaching/", import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
const steps = (seconds) => [{ type: "step", kind: "run", length: { by: "time", seconds }, terrain: "any" }];
const w = { name: "Dužina", notes: "Lagano", tags: ["dužina"], items: steps(2400) };
const today = "2026-12-30";
const said = cleanReport({ outcome: "done", effort: 6, feeling: 4, pain: "Koleno", seconds: 2500, km: 6.4, note: " Super " });

let db, lib;
const join = async (coach, athlete) => {
  const t = P.newToken();
  await P.createInvite(db, coach, t.hash);
  await P.acceptInvite(db, { hash: t.hash, athleteId: athlete, consent: "2026-12-18",
    profile: { name: athlete.toUpperCase(), hours: null, days: [], injuries: "" }, race: null, ai: false });
  await db.query("update coaching_links set started_at = '2026-12-10T12:00Z' where athlete_id = $1 and ended_at is null", [athlete]);
};
before(async () => { db = new PGlite(); await db.exec(sql); });
beforeEach(async () => {
  const tables = (await db.query("select tablename from pg_tables where tablename like 'coaching_%'")).rows.map((r) => r.tablename);
  await db.exec(`truncate ${tables.join(", ")}`);
  await db.exec("insert into coaching_coaches (user_id, name) values ('z', 'Željko'), ('y', 'Jovana')");
  await join("z", "v");
  await join("z", "m");
  lib = await L.createWorkout(db, "z", w, crypto.randomUUID());
});
const who = { coachId: "z", athleteId: "v" };
async function planned(day, publish = true) {
  const p = await N.placeWorkout(db, who, { workoutId: lib.id, day, requestId: crypto.randomUUID() });
  return publish ? (await N.publish(db, who, [{ id: p.id, version: 1 }]))[0] : p;
}

test("a report needs an outcome, and effort unless it was missed", () => {
  assert.equal(cleanReport({ outcome: "done" }), null);
  assert.equal(cleanReport({ outcome: "done", effort: 11 }), null);
  assert.equal(cleanReport({ outcome: "done", effort: 5, seconds: "60" }), null);
  assert.equal(cleanReport({ outcome: "great", effort: 5 }), null);
  assert.equal(cleanReport({ outcome: "done", effort: 5, note: "x".repeat(2001) }), null);
  const bare = cleanReport({ outcome: "partly", effort: 5 });
  assert.deepEqual([bare.pain, bare.feeling, bare.seconds, bare.stomach], [null, null, null, null], "not asked is not 'no'");
  assert.equal(cleanReport({ outcome: "done", effort: 5, pain: "" }).pain, "");
  const missed = cleanReport({ outcome: "missed", effort: 9, pain: "Koleno", note: "Prehlada" });
  assert.deepEqual([missed.effort, missed.pain, missed.note], [null, null, "Prehlada"]);
});

test("food is asked about only over 90 minutes", () => {
  assert.equal(asksFuel(steps(90 * 60)), false);
  assert.equal(asksFuel(steps(90 * 60 + 1)), true);
});

test("the coach sees what the runner reported, and saving again changes it", async () => {
  const p = await planned("2026-12-29");
  const saved = await R.saveRun(db, "v", p.id, said, today);
  assert.deepEqual(reportOf(saved), said);
  assert.deepEqual(await R.coachRuns(db, "z"), [saved]);
  assert.deepEqual([saved.athlete.name, saved.workout.name, saved.day, saved.demo], ["V", "Dužina", "2026-12-29", false]);
  await Promise.all([R.saveRun(db, "v", p.id, said, today), R.saveRun(db, "v", p.id, cleanReport({ outcome: "missed" }), today)]);
  const [only, ...rest] = await R.myRuns(db, "v");
  assert.deepEqual([rest.length, only.outcome, only.result, only.pain], [0, "missed", null, null]);
});

test("only the runner's own published workouts, up to today", async () => {
  const mine = await planned("2026-12-30");
  assert.equal(await R.saveRun(db, "m", mine.id, said, today), null, "another runner's");
  assert.equal(await R.saveRun(db, "v", (await planned("2026-12-31")).id, said, today), null, "tomorrow's");
  assert.equal(await R.saveRun(db, "v", (await planned("2026-12-29", false)).id, said, today), null, "a draft");
  assert.ok(await R.saveRun(db, "v", mine.id, said, today));
  assert.equal(await R.saveRun(db, "m", mine.id, said, today), null, "nor over an existing report");
  assert.equal(await R.removeRun(db, "m", mine.id), false);
  assert.equal((await R.myRuns(db, "v")).length, 1);
});

test("a report keeps the workout as it was, and outlives it", async () => {
  const p = await planned("2026-12-29");
  await R.saveRun(db, "v", p.id, said, today);
  await N.updatePlanned(db, who, p.id, { ...w, name: "Novo ime" }, p.version);
  await N.setRemoved(db, who, p.id, true);
  const again = await R.saveRun(db, "v", p.id, { ...said, effort: 8 }, today);
  assert.deepEqual([again.workout.name, again.result.effort], ["Dužina", 8]);
});

test("another coach, an ended coaching and an earlier time stay closed", async () => {
  const [old, recent] = [await planned("2026-12-05"), await planned("2026-12-20")];
  for (const p of [old, recent]) await R.saveRun(db, "v", p.id, said, today);
  assert.deepEqual((await R.coachRuns(db, "z", "v")).map((r) => r.day), ["2026-12-20"]);
  assert.deepEqual(await R.coachRuns(db, "z", "m"), []);
  assert.deepEqual(await R.coachRuns(db, "y", "v"), []);
  await P.endCoaching(db, { athleteId: "v" });
  assert.deepEqual(await R.coachRuns(db, "z", "v"), []);
  assert.equal((await R.myRuns(db, "v")).length, 2, "the runner keeps them");
  await join("y", "v");
  await db.query("update coaching_links set started_at = '2026-12-25T12:00Z' where coach_id = 'y'");
  assert.deepEqual(await R.coachRuns(db, "y", "v"), [], "a new coach sees nothing from before");
});

test("remove, download and delete", async () => {
  const [a, b] = [await planned("2026-12-28"), await planned("2026-12-29")];
  for (const p of [a, b]) await R.saveRun(db, "v", p.id, said, today);
  assert.equal(await R.removeRun(db, "v", a.id), true);
  const file = await N.exportAthlete(db, "v");
  assert.deepEqual(file.runs.map((r) => [r.day, r.pain, r.km]), [["2026-12-29", "Koleno", 6.4]]);
  await N.deleteAthlete(db, "v");
  assert.equal((await db.query("select 1 from coaching_runs")).rows.length, 0);
});

const lap = { seconds: 1200, km: 3.1, climb: 40, heart: 150 };
const start = "2026-12-29T07:00:00.000Z";
const watch = cleanReport({ ...said, start, climb: 310, heart: 151, laps: [lap, lap] });
const extra = { day: "2026-12-29", name: "Uz Suvu planinu" };

test("climb, heart rate and laps only come with a file", () => {
  assert.deepEqual([watch.climb, watch.heart, watch.laps.length, watch.start], [310, 151, 2, start]);
  const typed = cleanReport({ ...said, climb: 310, heart: 151, laps: [lap, lap] });
  assert.deepEqual([typed.climb, typed.heart, typed.laps], [null, null, null]);
  assert.equal(cleanReport({ ...said, start, laps: [lap] }).laps, null, "one lap says nothing");
  for (const bad of [{ start: "juče" }, { start: "2050-01-01T00:00:00Z" }, { start, heart: 900 }, { start, laps: [{ seconds: "x" }] }, { start, laps: Array(501).fill(lap) }])
    assert.equal(cleanReport({ ...said, ...bad }), null, JSON.stringify(bad).slice(0, 60));
});

test("the closest duration is the likeliest workout", () => {
  const p = (id, seconds) => ({ id, kind: "workout", workout: { ...w, items: steps(seconds) } });
  assert.equal(bestMatch([p("a", 1800), p("b", 5400), { id: "n", kind: "note" }], 5000).id, "b");
  assert.equal(bestMatch([], 5000), null);
});

test("the same run is added once, whichever way it comes", async () => {
  const [a, b] = [await planned("2026-12-28"), await planned("2026-12-29")];
  const saved = await R.saveRun(db, "v", b.id, watch, today);
  assert.deepEqual(reportOf(saved), watch);
  assert.deepEqual(reportOf(await R.saveRun(db, "v", b.id, watch, today)), watch, "saving it again is fine");
  const near = { ...watch, start: "2026-12-29T07:00:40.000Z" };
  assert.deepEqual(await R.saveRun(db, "v", a.id, near, today), { twice: "2026-12-29" });
  assert.deepEqual(await R.saveExtra(db, "v", crypto.randomUUID(), extra, near), { twice: "2026-12-29" });
  assert.equal(await R.addedOn(db, "v", start), "2026-12-29");
  assert.equal(await R.addedOn(db, "m", start), null, "another runner may run at the same time");
  assert.ok((await R.saveExtra(db, "v", crypto.randomUUID(), extra, { ...watch, start: "2026-12-29T17:00:00.000Z" })).id, "a second run that day");
});

test("two saves of one file at once leave one run", async () => {
  const both = await Promise.all([1, 2].map(() => R.saveExtra(db, "v", crypto.randomUUID(), extra, watch)));
  assert.equal(both.filter((x) => "twice" in x).length, 1);
  assert.equal((await R.myRuns(db, "v")).length, 1);
});

test("a run nobody planned", async () => {
  const id = crypto.randomUUID();
  const saved = await R.saveExtra(db, "v", id, extra, watch);
  assert.deepEqual([saved.id, saved.plannedId, saved.workout.name, saved.day, saved.plannedSeconds], [id, null, "Uz Suvu planinu", "2026-12-29", 0]);
  assert.deepEqual(await R.coachRuns(db, "z", "v"), [saved]);
  assert.equal(await R.saveExtra(db, "m", id, extra, { ...watch, effort: 1 }), null, "another runner can't write over it");
  assert.equal(await R.removeRun(db, "m", id), false);
  assert.equal((await R.saveExtra(db, "v", id, extra, { ...watch, effort: 9 })).result.effort, 9);
  assert.equal((await R.myRuns(db, "v")).length, 1);
  assert.equal((await N.exportAthlete(db, "v")).runs[0].laps.length, 2);
  assert.equal(await R.removeRun(db, "v", id), true);
});

test("a planned run can't be changed or removed as an unplanned one", async () => {
  const p = await planned("2026-12-29");
  const { id } = await R.saveRun(db, "v", p.id, said, today);
  assert.equal(await R.saveExtra(db, "v", id, extra, watch), null);
  assert.equal(await R.removeRun(db, "v", id), false);
});
