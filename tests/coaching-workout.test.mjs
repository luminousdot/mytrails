// The coaching workout format (src/lib/coaching/workout.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as W from "../src/lib/coaching/workout.ts";

const time = (kind, seconds, extra = {}) => ({ type: "step", kind, length: { by: "time", seconds }, terrain: "any", ...extra });
const d = (kind, value, extra = {}) => ({
  kind, by: "time", value, est_seconds: null, approx: false, flexible: false, share: null, rpe_min: null, rpe_max: null, build: false,
  pace_min: null, pace_max: null, hr_min: null, hr_max: null, terrain: "any", note: "", group: 0, times: 1, ...extra,
});
const draft = (steps, extra = {}) => ({
  status: "workout", question: "", name: "Test", notes: "", tags: [], total_seconds: null, steps, assumptions: [], ...extra,
});
const strides = [d("run", 20, { group: 1, times: 4 }), d("rest", 60, { group: 1, times: 4 })];

test("Željko's long run with intervals adds up to 1:09:00", () => {
  const items = [
    { type: "step", kind: "run", length: { by: "lap", seconds: 2400 }, rpe: { min: 5, max: 5 }, terrain: "any" },
    { type: "repeat", times: 3, steps: [time("run", 300, { pace: { min: 320, max: 340 } }), time("rest", 180)] },
    time("cooldown", 300),
  ];
  assert.deepEqual(W.totals(items), { seconds: 4140, approx: true, meters: 0, climb: 0, unknown: 0 });
  assert.equal(W.clock(4140), "1:09:00");
  assert.equal(W.clock(1800), "30:00");
});

test("30 min with 4 x 20 s strides stretches the easy running to fit", () => {
  const { workout, warnings } = W.fromDraft(draft(
    [d("run", 1200, { flexible: true }), ...strides, d("cooldown", 300, { flexible: true })], { total_seconds: 1800 }));
  assert.deepEqual(warnings, []);
  assert.equal(workout.items.length, 3);
  assert.equal(workout.items[0].length.seconds, 1180);
  assert.equal(workout.items[1].times, 4);
  assert.equal(workout.items[2].length.seconds, 300);
  assert.equal(W.totals(workout.items).seconds, 1800);
});

test("a total that can't fit leaves the steps alone and warns", () => {
  const { workout, warnings } = W.fromDraft(draft(
    [d("warmup", 600, { flexible: true }), d("run", 300, { group: 1, times: 6 })], { total_seconds: 1200 }));
  assert.deepEqual(warnings, ["total-too-short"]);
  assert.equal(workout.items[0].length.seconds, 600);
  assert.deepEqual(W.fromDraft(draft([d("run", 600)], { total_seconds: 1200 })).warnings, ["nothing-to-stretch"]);
});

test("mountain long run: first two thirds easy, then a progression", () => {
  const { workout, warnings } = W.fromDraft(draft([
    d("run", 0, { share: 0.667, rpe_min: 4, rpe_max: 5 }),
    d("run", 600, { flexible: true, rpe_min: 5, rpe_max: 7, build: true })], { total_seconds: 10800 }));
  assert.deepEqual(warnings, []);
  assert.deepEqual(workout.items.map((i) => i.length.seconds), [7200, 3600]);
  assert.deepEqual([!!workout.items[0].build, workout.items[1].build], [false, true]);
});

test("a repeated step the model left without a group still repeats", () => {
  const { workout } = W.fromDraft(draft([d("run", 1200, { flexible: true }), d("run", 60, { times: 6 })], { total_seconds: 1800 }));
  assert.deepEqual(workout.items.map((i) => i.type), ["step", "repeat"]);
  assert.equal(workout.items[1].times, 6);
  assert.equal(W.totals(workout.items).seconds, 1800);
});

test("unclear text gives no workout", () => {
  assert.equal(W.fromDraft(draft([], { status: "unclear", question: "Koliko dugo?" })).workout, null);
});

test("hill session: climb steps count climb, and unknown time is reported", () => {
  const up = { type: "step", kind: "run", length: { by: "climb", meters: 150 }, rpe: { min: 8, max: 8 }, terrain: "up" };
  const t = W.totals([time("warmup", 1200), { type: "repeat", times: 6, steps: [up, { type: "step", kind: "recovery", length: { by: "lap", seconds: 240 }, terrain: "down" }] }]);
  assert.deepEqual(t, { seconds: 2640, approx: true, meters: 0, climb: 900, unknown: 6 });
});

test("distance uses the pace midpoint", () => {
  const step = { type: "step", kind: "run", length: { by: "distance", meters: 2000 }, pace: { min: 320, max: 340 }, terrain: "any" };
  assert.deepEqual(W.totals([step]), { seconds: 660, approx: true, meters: 2000, climb: 0, unknown: 0 });
});

test("sanitize: swaps ranges, drops unknown fields, refuses nonsense", () => {
  const ok = W.sanitizeWorkout({ name: " A ", notes: "", tags: [], items: [time("run", 600, { rpe: { min: 7, max: 5 }, evil: 1 })] });
  assert.equal(ok.name, "A");
  assert.deepEqual(ok.items[0].rpe, { min: 5, max: 7 });
  assert.equal("evil" in ok.items[0], false);
  const one = (item, name = "A") => W.sanitizeWorkout({ name, notes: "", tags: [], items: [item] });
  assert.equal(one(time("run", 600), ""), null);
  assert.equal(one(time("run", -5)), null);
  assert.equal(one(time("run", NaN)), null);
  assert.equal(one({ type: "repeat", times: 51, steps: [time("run", 60)] }), null);
  assert.equal(W.sanitizeWorkout({ name: "A", notes: "", tags: [], items: [] }), null);
  assert.equal(W.sanitizeWorkout(null), null);
});

test("bars", () => {
  assert.deepEqual(W.bars([time("warmup", 600), { type: "repeat", times: 2, steps: [time("run", 60, { rpe: { min: 8, max: 9 } }), time("rest", 30)] }])
    .map((b) => [b.kind, b.seconds, b.level]),
  [["warmup", 600, 2], ["run", 60, 5], ["rest", 30, 0], ["run", 60, 5], ["rest", 30, 0]]);
});

test("a stretchable step without a length still gives a workout, with the warning", () => {
  const steps = [d("run", 0, { flexible: true }), d("run", 300, { group: 1, times: 6 })];
  const { workout, warnings } = W.fromDraft(draft(steps, { total_seconds: 1200 }));
  assert.deepEqual(warnings, ["total-too-short"]);
  assert.deepEqual(workout.items, [time("run", 60), { type: "repeat", times: 6, steps: [time("run", 300)] }].map((i) => W.sanitizeWorkout({ name: "x", items: [i] }).items[0]));
});
