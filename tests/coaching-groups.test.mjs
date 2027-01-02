// The groups a coach picks workouts from (src/lib/coaching/groups.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { EXAMPLE_WORKOUTS } from "../src/lib/coaching/examples.ts";
import { GROUPS, groupOf, grouped } from "../src/lib/coaching/groups.ts";

const step = (minutes, rpe, extra = {}) => ({ type: "step", kind: "run", length: { by: "time", seconds: minutes * 60 }, rpe: { min: rpe, max: rpe }, terrain: "any", ...extra });
const workout = (tags, ...items) => ({ name: "x", notes: "", tags, items });

test("a tag decides, in either language, and a long run stays long whatever is in it", () => {
  for (const [tags, want] of [
    [["dužina"], "long"], [["duzina"], "long"], [["tempo", "dužina"], "long"], [["trail", "dužina"], "long"],
    [["Uzbrdo", "intervali"], "hills"], [["hills"], "hills"], [["trail"], "hills"], [["trail", "kratko"], "short"],
    [["fartlek"], "speed"], [["intervals"], "speed"], [["srednje"], "medium"], [["kratko"], "short"],
  ]) assert.equal(groupOf(workout(tags, step(60, 4))), want, tags.join());
});

test("without a tag that says it, what is in the workout decides", () => {
  assert.equal(groupOf(workout([], step(120, 4))), "long");
  assert.equal(groupOf(workout(["moje"], step(60, 4))), "medium");
  assert.equal(groupOf(workout([], step(40, 4))), "short");
  assert.equal(groupOf(workout([], step(20, 3), { type: "repeat", times: 6, steps: [step(3, 8, { terrain: "up" })] })), "hills");
  assert.equal(groupOf(workout([], step(15, 3), step(25, 7))), "speed");
  assert.equal(groupOf(workout([], step(30, 3), { type: "repeat", times: 6, steps: [step(1 / 3, 9)] })), "short", "strides don't make it a speed workout");
});

test("every workout is in one group, the shortest first, and a search leaves out empty groups", () => {
  const all = grouped(EXAMPLE_WORKOUTS);
  assert.deepEqual(all.map((g) => g.group), [...GROUPS]);
  assert.equal(all.reduce((n, g) => n + g.workouts.length, 0), EXAMPLE_WORKOUTS.length);
  assert.ok(all.every((g) => g.workouts.length >= 3), "each group has something to choose from");
  assert.equal(all[0].workouts[0].name, "Dužina sa tempom pri kraju");
  const found = grouped(EXAMPLE_WORKOUTS, "brda");
  assert.deepEqual(found.map((g) => g.group), ["hills"]);
  assert.deepEqual(grouped(EXAMPLE_WORKOUTS, "nema ovoga"), []);
});
