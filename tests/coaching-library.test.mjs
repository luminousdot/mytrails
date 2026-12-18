// The coach's workout library in Postgres (src/lib/coaching/library.ts), run on
// an in-memory Postgres. Run: npm test
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as L from "../src/lib/coaching/library.ts";

const dir = new URL("../db/coaching/", import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
const R1 = "11111111-1111-4111-8111-111111111111";
const R2 = "22222222-2222-4222-8222-222222222222";
const w = {
  name: "Dužina", notes: "Lagano", tags: ["dužina", "brdo"],
  items: [{ type: "step", kind: "run", length: { by: "time", seconds: 2400 }, terrain: "any" }],
};

let db;
before(async () => {
  db = new PGlite();
  await db.exec(sql);
});
beforeEach(() => db.exec("truncate coaching_coaches, coaching_workouts, coaching_typing_use"));

test("a saved workout comes back as it went in", async () => {
  const s = await L.createWorkout(db, "a", w, R1);
  const { id, version, createdAt, lastUsedAt, ...rest } = await L.getWorkout(db, "a", s.id);
  assert.deepEqual(rest, w);
  assert.equal(id, s.id);
  assert.equal(version, 1);
  assert.equal(new Date(createdAt).toISOString(), createdAt);
  assert.equal(lastUsedAt, null);
});

test("newest first", async () => {
  const two = await L.createWorkout(db, "a", { ...w, name: "Tempo" }, R2);
  const one = await L.createWorkout(db, "a", w, R1);
  await db.query("update coaching_workouts set created_at = now() - interval '1 day' where id = $1", [one.id]);
  assert.deepEqual((await L.listWorkouts(db, "a")).map((s) => s.id), [two.id, one.id]);
});

test("the same request saves once", async () => {
  const one = await L.createWorkout(db, "a", w, R1);
  const two = await L.createWorkout(db, "a", w, R1);
  assert.equal(one.id, two.id);
  assert.equal((await L.listWorkouts(db, "a")).length, 1);
});

test("a coach never sees or changes another coach's workout", async () => {
  const s = await L.createWorkout(db, "a", w, R1);
  assert.equal(await L.getWorkout(db, "b", s.id), null);
  assert.equal(await L.updateWorkout(db, "b", s.id, w, 1), null);
  assert.equal(await L.setDeleted(db, "b", s.id, true), false);
  assert.deepEqual(await L.listWorkouts(db, "b"), []);
});

test("an older version can't overwrite a newer one", async () => {
  const s = await L.createWorkout(db, "a", w, R1);
  assert.equal((await L.updateWorkout(db, "a", s.id, { ...w, name: "B" }, 1)).version, 2);
  assert.equal(await L.updateWorkout(db, "a", s.id, { ...w, name: "C" }, 1), "stale");
  assert.equal((await L.getWorkout(db, "a", s.id)).name, "B");
});

test("delete and undo", async () => {
  const s = await L.createWorkout(db, "a", w, R1);
  assert.equal(await L.setDeleted(db, "a", s.id, true), true);
  assert.deepEqual(await L.listWorkouts(db, "a"), []);
  assert.equal(await L.getWorkout(db, "a", s.id), null);
  assert.equal(await L.updateWorkout(db, "a", s.id, w, 1), null);
  assert.equal(await L.setDeleted(db, "a", s.id, false), true);
  assert.equal((await L.listWorkouts(db, "a")).length, 1);
});

test("daily limit, also for requests at the same moment", async () => {
  const turns = await Promise.all([1, 2, 3].map(() => L.takeTypingTurn(db, "a", "2026-12-18", 2)));
  assert.equal(turns.filter(Boolean).length, 2);
  assert.equal(await L.takeTypingTurn(db, "a", "2026-12-19", 2), true);
});

test("only active coaches count", async () => {
  await db.query("insert into coaching_coaches (user_id, status) values ('a','active'),('b','ended')");
  assert.deepEqual([await L.isCoach(db, "a"), await L.isCoach(db, "b"), await L.isCoach(db, "c")], [true, false, false]);
});

test("a typed change sent again is found, not applied twice", async () => {
  const s = await L.createWorkout(db, "a", w, R1, { assumptions: ["RPE"], warnings: [] });
  assert.deepEqual((await L.findTyped(db, "a", R1)).reply, { assumptions: ["RPE"], warnings: [] });
  const reply = { assumptions: [], warnings: ["total-too-short"] };
  const v2 = await L.updateWorkout(db, "a", s.id, { ...w, name: "B" }, 1, { requestId: R2, reply });
  assert.deepEqual(await L.findTyped(db, "a", R2), { workout: v2, reply });
  assert.equal(await L.findTyped(db, "b", R2), null);
  await L.updateWorkout(db, "a", s.id, { ...w, name: "C" }, 2);
  assert.equal(await L.findTyped(db, "a", R2), null, "a later save by hand is not that change");
});

test("the same save sent again after a lost reply is not a conflict", async () => {
  const s = await L.createWorkout(db, "a", w, R1);
  const v2 = await L.updateWorkout(db, "a", s.id, { ...w, name: "B" }, 1);
  assert.deepEqual(await L.updateWorkout(db, "a", s.id, { ...w, name: "B" }, 1), v2);
});

test("deleting an older version leaves the newer one", async () => {
  const s = await L.createWorkout(db, "a", w, R1);
  await L.updateWorkout(db, "a", s.id, { ...w, name: "B" }, 1);
  assert.equal(await L.setDeleted(db, "a", s.id, true, 1), "stale");
  assert.equal((await L.getWorkout(db, "a", s.id)).name, "B");
  assert.equal(await L.setDeleted(db, "a", s.id, true, 2), true);
  assert.equal(await L.setDeleted(db, "a", s.id, true, 2), true, "sent again");
});
