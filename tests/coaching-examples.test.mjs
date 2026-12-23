// The example workouts (src/lib/coaching/examples.ts), on an in-memory Postgres. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { EXAMPLE_WORKOUTS, addExampleWorkouts } from "../src/lib/coaching/examples.ts";
import { listWorkouts, setDeleted } from "../src/lib/coaching/library.ts";
import { sanitizeWorkout } from "../src/lib/coaching/workout.ts";

test("every example is something the editor itself would save, under its own name", () => {
  for (const w of EXAMPLE_WORKOUTS) assert.deepEqual(sanitizeWorkout(w), w, w.name);
  assert.equal(new Set(EXAMPLE_WORKOUTS.map((w) => w.name)).size, EXAMPLE_WORKOUTS.length);
  assert.deepEqual([...new Set(EXAMPLE_WORKOUTS.flatMap((w) => w.tags))], ["kratko", "srednje", "dužina", "fartlek", "tempo", "trail"]);
});

test("they land in this coach's library in order, once, and a removed one can come back", async () => {
  const db = new PGlite();
  const dir = new URL("../db/coaching/", import.meta.url);
  await db.exec(readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n"));
  await db.exec("insert into coaching_coaches (user_id, name) values ('z', 'Željko'), ('y', 'Jovana')");
  const names = EXAMPLE_WORKOUTS.map((w) => w.name);
  assert.deepEqual((await addExampleWorkouts(db, "z")).added, names);
  const list = await listWorkouts(db, "z");
  assert.deepEqual(list.map(({ name, notes, tags, items }) => ({ name, notes, tags, items })), EXAMPLE_WORKOUTS);
  assert.equal((await listWorkouts(db, "y")).length, 0);
  assert.deepEqual(await addExampleWorkouts(db, "z"), { added: [], kept: names });
  await setDeleted(db, "z", list[0].id, true);
  assert.deepEqual((await addExampleWorkouts(db, "z")).added, [names[0]]);
});
