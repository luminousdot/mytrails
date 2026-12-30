// What runners report (src/lib/coaching/runs.ts and report.ts), run on an in-memory Postgres. Run: npm test
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as L from "../src/lib/coaching/library.ts";
import * as P from "../src/lib/coaching/people.ts";
import * as N from "../src/lib/coaching/plan.ts";
import * as R from "../src/lib/coaching/runs.ts";
import { asksFuel, cleanReport, reportOf } from "../src/lib/coaching/report.ts";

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
