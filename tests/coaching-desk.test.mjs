// What the library screen does when replies arrive late or from another window. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { desk, startDesk } from "../src/lib/coaching/desk.ts";

const w = (id, version = 1, name = id) => ({ id, version, name, notes: "", tags: [], items: [], createdAt: `2026-12-1${id.length}T00:00:00.000Z`, lastUsedAt: null });
const run = (s, ...actions) => actions.reduce(desk, s);
const saved = (workout, sent = "tempo") => ({ type: "typed", workout, sent, assumptions: ["x"], warnings: [] });
const go = (view) => ({ type: "go", view });
const open = (id) => ({ mode: "open", id });
const edit = (id, key) => ({ mode: "edit", id, key });

test("a typed workout opens, and its text is cleared", () => {
  const s = run(startDesk([]), { type: "text", text: "tempo" }, saved(w("a")));
  assert.deepEqual([s.view, s.text, s.notices.a.kind, s.fresh], [open("a"), "", "created", ["a"]]);
});

test("a typed workout that arrives later leaves the coach where they are", () => {
  const start = run(startDesk([w("b")]), { type: "text", text: "tempo" }, go(open("b")), saved(w("a")));
  assert.deepEqual(start.view, open("b"));
  assert.equal(start.text, "");
  const next = run(startDesk([]), { type: "text", text: "novi tekst" }, saved(w("a")));
  assert.deepEqual([next.view, next.text], [{ mode: "type" }, "novi tekst"]);
});

test("a newer version from another window can't be undone away", () => {
  const changed = run(startDesk([w("a")]), go(open("a")), { type: "changed", before: w("a"), after: w("a", 2), assumptions: [], warnings: [] });
  assert.equal(changed.earlier.a.length, 1);
  const s = run(changed, { type: "outside", workout: w("a", 3) });
  assert.deepEqual([s.workouts[0].version, s.earlier.a, s.notices.a.kind], [3, undefined, "newer"]);
  const made = run(startDesk([]), saved(w("a")), { type: "outside", workout: w("a", 2) });
  assert.equal(made.notices.a.kind, "newer", "no undo that would delete it");
});

test("a late save doesn't close another editor or forget its changes", () => {
  const s = run(startDesk([w("a"), w("b")]), go(edit("a", 1)), { type: "dirty", dirty: true }, go(edit("b", 2)), { type: "dirty", dirty: true },
    { type: "edited", key: 1, before: w("a"), after: w("a", 2) });
  assert.deepEqual([s.view, s.dirty], [edit("b", 2), true]);
  assert.equal(s.workouts.find((x) => x.id === "a").version, 2);
  const own = run(startDesk([w("a")]), go(edit("a", 1)), { type: "dirty", dirty: true }, { type: "edited", key: 1, before: w("a"), after: w("a", 2) });
  assert.deepEqual([own.view, own.dirty, own.earlier.a.length], [open("a"), false, 1]);
});

test("a late delete or undo doesn't close what the coach opened since", () => {
  const form = edit(null, 7);
  const start = run(startDesk([w("a")]), go(form), { type: "dirty", dirty: true });
  const gone = run(start, { type: "deleted", workout: w("a") });
  assert.deepEqual([gone.view, gone.dirty, gone.workouts], [form, true, []]);
  assert.deepEqual(run(gone, { type: "restored", workout: w("a") }).view, form);
  const undone = run(startDesk([]), saved(w("a")), go(form), { type: "text", text: "drugo" }, { type: "undoneCreate", workout: w("a"), text: "tempo" });
  assert.deepEqual([undone.view, undone.text, undone.deleted?.id], [form, "drugo", "a"], "new text stays; the workout can still be restored");
});

test("undoing a typed workout gives its text back", () => {
  const s = run(startDesk([]), { type: "text", text: "tempo" }, saved(w("a")), { type: "undoneCreate", workout: w("a"), text: "tempo" });
  assert.deepEqual([s.view, s.text, s.workouts, s.deleted], [{ mode: "type" }, "tempo", [], null]);
});

test("a failed undo keeps its button, and the message goes away when moving on", () => {
  const s = run(startDesk([w("a")]), go(open("a")), { type: "deleted", workout: w("a") }, { type: "failed" });
  assert.deepEqual([s.failed, s.deleted.id, s.view], [true, "a", { mode: "type" }]);
  assert.equal(run(s, go({ mode: "type" })).failed, false);
  assert.equal(run(s, { type: "restored", workout: w("a") }).failed, false);
});

test("going back a version keeps the ones before it", () => {
  const change = (n) => ({ type: "changed", before: w("a", n), after: w("a", n + 1), assumptions: [], warnings: [] });
  const s = run(startDesk([w("a")]), go(open("a")), change(1), change(2), { type: "undone", workout: w("a", 4) });
  assert.deepEqual([s.earlier.a.map((x) => x.version), s.notices.a, s.workouts[0].version], [[1], undefined, 4]);
});
