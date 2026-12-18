// A runner's planned training (src/lib/coaching/plan.ts), run on an in-memory
// Postgres. Run: npm test
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as L from "../src/lib/coaching/library.ts";
import * as P from "../src/lib/coaching/people.ts";
import * as N from "../src/lib/coaching/plan.ts";

const dir = new URL("../db/coaching/", import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
const w = {
  name: "Dužina", notes: "Lagano", tags: ["dužina"],
  items: [{ type: "step", kind: "run", length: { by: "time", seconds: 2400 }, terrain: "any" }],
};

let db, lib;
before(async () => {
  db = new PGlite();
  await db.exec(sql);
});
beforeEach(async () => {
  const tables = (await db.query("select tablename from pg_tables where tablename like 'coaching_%'")).rows.map((r) => r.tablename);
  await db.exec(`truncate ${tables.join(", ")}`);
  await db.exec("insert into coaching_coaches (user_id, name) values ('z', 'Željko'), ('y', 'Jovana')");
  const t = P.newToken();
  await P.createInvite(db, "z", t.hash);
  await P.acceptInvite(db, { hash: t.hash, athleteId: "v", consent: "2026-12-18",
    profile: { name: "Vlada", hours: null, days: [], injuries: "" }, race: null, ai: false });
  lib = await L.createWorkout(db, "z", w, crypto.randomUUID());
});

const who = { coachId: "z", athleteId: "v" };
const place = (day, requestId = crypto.randomUUID()) => N.placeWorkout(db, who, { workoutId: lib.id, day, requestId });
const week = ["2026-12-14", "2026-12-20"];

test("placing copies: later library changes don't touch the plan", async () => {
  const p = await place("2026-12-15");
  await L.updateWorkout(db, "z", lib.id, { ...w, name: "Novo ime" }, 1);
  const [saved] = await N.listPlan(db, who, ...week);
  assert.deepEqual([saved.workout.name, saved.day, saved.status, saved.libraryId], [w.name, "2026-12-15", "draft", lib.id]);
  await N.updatePlanned(db, who, p.id, { ...w, name: "Samo za Vladu" }, 1);
  assert.equal((await L.getWorkout(db, "z", lib.id)).name, "Novo ime");
  assert.notEqual((await L.getWorkout(db, "z", lib.id)).lastUsedAt, null);
});

test("a double tap places one workout", async () => {
  const r = crypto.randomUUID();
  assert.equal((await place("2026-12-15", r)).id, (await place("2026-12-15", r)).id);
  assert.equal((await N.listPlan(db, who, ...week)).length, 1);
});

test("one rest a day", async () => {
  const a = await N.placeRest(db, who, { day: "2026-12-16", requestId: crypto.randomUUID() });
  const b = await N.placeRest(db, who, { day: "2026-12-16", requestId: crypto.randomUUID() });
  assert.equal(a.id, b.id);
  await N.setRemoved(db, who, a.id, true, 1);
  await N.placeRest(db, who, { day: "2026-12-16", requestId: crypto.randomUUID() });
  assert.equal(await N.setRemoved(db, who, a.id, false), false, "the day has a new rest");
});

test("the runner never gets a draft, in the plan or the download", async () => {
  const p = await place("2026-12-15");
  await N.placeRest(db, who, { day: "2026-12-16", requestId: crypto.randomUUID() });
  assert.deepEqual(await N.listTraining(db, "v", ...week), []);
  assert.equal(JSON.stringify(await N.exportAthlete(db, "v")).includes(w.name), false);
  await N.publish(db, who, [{ id: p.id, version: 1 }]);
  assert.deepEqual((await N.listTraining(db, "v", ...week)).map((x) => x.id), [p.id]);
  assert.equal(JSON.stringify(await N.exportAthlete(db, "v")).includes(w.name), true);
});

test("a private note never reaches the runner, even when the week is published", async () => {
  const add = (title, priv) => N.placeNote(db, who, { day: "2026-12-15", note: { title, text: "", private: priv }, requestId: crypto.randomUUID() });
  const [p, s] = [await add("Pitaj za koleno", true), await add("Broj podigni do 10h", false)];
  assert.deepEqual((await N.publish(db, who, [{ id: p.id, version: 1 }, { id: s.id, version: 1 }])).map((x) => x.id), [s.id]);
  const seen = JSON.stringify([await N.listTraining(db, "v", ...week), await N.exportAthlete(db, "v")]);
  assert.equal(seen.includes("koleno"), false);
  assert.equal(seen.includes("Broj"), true);
  await N.updateNote(db, who, s.id, { title: "Broj podigni do 10h", text: "", private: true }, 2);
  assert.deepEqual(await N.listTraining(db, "v", ...week), []);
});

test("changing a published workout keeps it published", async () => {
  const p = await place("2026-12-15");
  await N.publish(db, who, [{ id: p.id, version: 1 }]);
  await N.updatePlanned(db, who, p.id, { ...w, name: "Kraće" }, 2);
  assert.deepEqual((await N.listTraining(db, "v", ...week)).map((x) => x.workout.name), ["Kraće"]);
});

test("an edit opened before publishing doesn't go live unseen", async () => {
  const p = await place("2026-12-15");
  await N.publish(db, who, [{ id: p.id, version: 1 }]);
  const r = await N.updatePlanned(db, who, p.id, { ...w, name: "Mislio da je nacrt" }, 1);
  assert.notEqual(r.status, "saved");
  assert.deepEqual((await N.listTraining(db, "v", ...week)).map((x) => x.workout.name), [w.name]);
});

test("publishing skips what changed since the coach looked", async () => {
  const [a, b] = [await place("2026-12-15"), await place("2026-12-16")];
  await N.updatePlanned(db, who, b.id, { ...w, name: "Iz drugog prozora" }, 1);
  const done = await N.publish(db, who, [{ id: a.id, version: 1 }, { id: b.id, version: 1 }]);
  assert.deepEqual(done.map((x) => x.id), [a.id]);
});

test("an older version can't overwrite, move or remove a newer one", async () => {
  const p = await place("2026-12-15");
  assert.equal((await N.movePlanned(db, who, p.id, "2026-12-18", 1)).version, 2);
  assert.equal(await N.updatePlanned(db, who, p.id, w, 1), "stale");
  assert.equal(await N.movePlanned(db, who, p.id, "2026-12-19", 1), "stale");
  assert.equal(await N.setRemoved(db, who, p.id, true, 1), "stale");
  assert.equal((await N.listPlan(db, who, ...week))[0].day, "2026-12-18");
});

test("remove and undo", async () => {
  const p = await place("2026-12-15");
  assert.equal(await N.setRemoved(db, who, p.id, true, 1), true);
  assert.deepEqual(await N.listPlan(db, who, ...week), []);
  assert.equal(await N.setRemoved(db, who, p.id, false), true);
  assert.equal((await N.listPlan(db, who, ...week)).length, 1);
});

test("nothing works for another coach, or once coaching ends", async () => {
  const p = await place("2026-12-15");
  const tries = async (pair) => [
    await N.listPlan(db, pair, ...week), await N.updatePlanned(db, pair, p.id, w, 1), await N.movePlanned(db, pair, p.id, "2026-12-18", 1),
    await N.setRemoved(db, pair, p.id, true, 1), await N.publish(db, pair, [{ id: p.id, version: 1 }]),
    await N.placeRest(db, pair, { day: "2026-12-17", requestId: crypto.randomUUID() }),
    await N.placeWorkout(db, pair, { workoutId: lib.id, day: "2026-12-17", requestId: crypto.randomUUID() }),
    await N.placeNote(db, pair, { day: "2026-12-17", note: { title: "x", text: "", private: false }, requestId: crypto.randomUUID() })];
  const nothing = [null, null, null, false, null, null, null, null];
  assert.deepEqual(await tries({ coachId: "y", athleteId: "v" }), nothing);
  await P.endCoaching(db, who);
  assert.deepEqual(await tries(who), nothing);
});

test("delete removes everything about the runner and nobody else", async () => {
  await place("2026-12-15");
  assert.equal(await N.deleteAthlete(db, "v"), true);
  for (const t of ["planned", "links", "profiles", "races"])
    assert.equal((await db.query(`select 1 from coaching_${t} where athlete_id = 'v'`)).rows.length, 0, t);
  assert.equal((await db.query("select 1 from coaching_invites where used_by = 'v'")).rows.length, 0);
  assert.equal((await L.listWorkouts(db, "z")).length, 1);
});

test("ending coaching with the demo runner removes its plan too", async () => {
  const id = await P.addDemo(db, "z");
  await N.placeRest(db, { coachId: "z", athleteId: id }, { day: "2026-12-16", requestId: crypto.randomUUID() });
  await P.endCoaching(db, { coachId: "z", athleteId: id });
  assert.equal((await db.query("select 1 from coaching_planned where athlete_id = $1", [id])).rows.length, 0);
});

test("the runner learns which days wait for the coach, never what is on them", async () => {
  const p = await place("2026-12-15");
  await N.placeNote(db, who, { day: "2026-12-17", note: { title: "Pitaj za koleno", text: "", private: true }, requestId: crypto.randomUUID() });
  assert.deepEqual(await N.waitingDays(db, "v", ...week), ["2026-12-15"]);
  await N.publish(db, who, [{ id: p.id, version: 1 }]);
  assert.deepEqual(await N.waitingDays(db, "v", ...week), []);
  await place("2026-12-18");
  await P.endCoaching(db, { athleteId: "v" });
  assert.deepEqual(await N.waitingDays(db, "v", ...week), [], "nobody is coming to publish it");
});
