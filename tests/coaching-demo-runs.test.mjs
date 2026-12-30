// Made-up finished runs for the coach's feed. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../src/lib/coaching/days.ts";
import { DEMO_RUNNERS, demoPlan } from "../src/lib/coaching/demo.ts";
import { totals } from "../src/lib/coaching/workout.ts";
import { demoRuns } from "../src/lib/coaching/demoRuns.ts";
import { mergeRuns, needsAttention } from "../src/lib/coaching/report.ts";

const today = "2026-12-23";
const planOf = (r, n) => demoPlan(r, today).map((e, i) => ({ id: `${n}-${i}`, version: 1, libraryId: null, workout: null, note: null, ...e }));
const all = DEMO_RUNNERS.map((r, n) => demoRuns({ id: `demo:${n}`, name: r.profile.name, injuries: r.profile.injuries, hours: r.profile.hours }, planOf(r, n), today));

test("every run comes from a published workout in the two weeks before today", () => {
  DEMO_RUNNERS.forEach((r, n) => {
    const planned = new Map(planOf(r, n).map((p) => [p.id, p]));
    assert.ok(all[n].length > 0, r.profile.name);
    for (const run of all[n]) {
      const p = planned.get(run.id);
      assert.equal(p.kind, "workout");
      assert.equal(p.status, "published");
      assert.equal(run.day, p.day);
      assert.ok(run.day < today && run.day >= addDays(today, -14));
    }
  });
});

test("results are believable, and a missed run has none", () => {
  for (const run of all.flat()) {
    if (run.outcome === "missed") { assert.equal(run.result, null); continue; }
    const { seconds, km, climb, heart, effort, feeling } = run.result;
    const pace = seconds / km;
    assert.ok(pace > 300 && pace < 600, `pace ${pace}`);
    assert.ok(climb >= 0 && heart > 120 && heart < 190 && effort >= 1 && effort <= 10 && feeling >= 1 && feeling <= 5);
    const planned = totals(run.workout.items).climb;
    if (planned && run.outcome === "done") assert.ok(climb >= planned * 0.95 && climb <= planned * 1.2, `climb ${climb} of ${planned}`);
    assert.ok(run.outcome === "partly" ? seconds < run.plannedSeconds * 0.8 : seconds > run.plannedSeconds * 0.9);
  }
});

test("the same plan gives the same feed, newest first", () => {
  const again = demoRuns({ id: "demo:0", name: DEMO_RUNNERS[0].profile.name, injuries: "" }, planOf(DEMO_RUNNERS[0], 0), today);
  assert.deepEqual(again, all[0]);
  const days = mergeRuns(all).map((r) => r.day);
  assert.deepEqual(days, [...days].sort().reverse());
});

test("attention lists each runner once, pain before a missed run, and only the last week", () => {
  const run = (id, day, extra) => ({ id: id + day, athlete: { id, name: id }, day, pain: "", outcome: "done", ...extra });
  const list = needsAttention([
    run("a", "2026-12-22", { outcome: "missed" }), run("b", "2026-12-20", { pain: "Koleno" }), run("b", "2026-12-18", { outcome: "missed" }),
    run("c", "2026-12-22"), run("d", "2026-12-10", { pain: "Leđa" }),
  ], today);
  assert.deepEqual(list.map((r) => r.id), ["b2026-12-20", "a2026-12-22"]);
});

test("the demo always has pain and a missed run to look at", () => {
  for (let i = 0; i < 14; i++) {
    const day = addDays(today, i);
    const runs = mergeRuns(DEMO_RUNNERS.map((r, n) => demoRuns({ id: `demo:${n}`, name: r.profile.name, injuries: r.profile.injuries, hours: r.profile.hours },
      demoPlan(r, day).map((e, j) => ({ id: `${n}-${j}`, version: 1, libraryId: null, workout: null, note: null, ...e })), day)));
    const list = needsAttention(runs, day);
    assert.ok(list.some((r) => r.pain) && list.some((r) => r.outcome === "missed"), day);
  }
});
