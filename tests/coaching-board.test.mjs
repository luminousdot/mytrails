import { test } from "node:test";
import assert from "node:assert/strict";
import { board, startBoard } from "../src/lib/coaching/board.ts";

const p = (id, day, version = 1, extra = {}) => ({
  id, day, kind: "workout", status: "draft", version, workout: { name: id, notes: "", tags: [], items: [] }, libraryId: null, note: null, ...extra,
});

test("loaded replaces the days it covers and keeps the others", () => {
  const s = startBoard("2027-01-04", [p("a", "2027-01-04"), p("b", "2027-02-10")]);
  const next = board(s, { type: "loaded", from: "2027-01-01", to: "2027-01-31", plan: [p("c", "2027-01-05")] });
  assert.deepEqual(next.plan.map((x) => x.id).sort(), ["b", "c"]);
});

test("a late load keeps a workout placed after it was asked for", () => {
  let s = startBoard("2027-01-04", []);
  s = board(s, { type: "put", planned: p("new", "2027-01-06") });
  s = board(s, { type: "loaded", from: "2027-01-01", to: "2027-01-31", plan: [p("old", "2027-01-05")] });
  assert.deepEqual(s.plan.map((x) => x.id).sort(), ["new", "old"]);
});

test("a load that knows the placed workout wins over the screen's copy", () => {
  let s = startBoard("2027-01-04", []);
  s = board(s, { type: "put", planned: p("a", "2027-01-06", 1) });
  s = board(s, { type: "loaded", from: "2027-01-01", to: "2027-01-31", plan: [p("a", "2027-01-07", 2)] });
  assert.deepEqual(s.plan.map((x) => [x.id, x.day, x.version]), [["a", "2027-01-07", 2]]);
});

test("put replaces by id", () => {
  let s = startBoard("2027-01-04", [p("a", "2027-01-04")]);
  s = board(s, { type: "put", planned: p("a", "2027-01-09", 2, { status: "published" }) });
  assert.equal(s.plan.length, 1);
  assert.equal(s.plan[0].day, "2027-01-09");
  assert.equal(s.plan[0].status, "published");
});

test("removed then restored returns the same plan", () => {
  const start = startBoard("2027-01-04", [p("a", "2027-01-04"), p("b", "2027-01-05")]);
  const gone = board(start, { type: "removed", id: "a" });
  assert.deepEqual(gone.plan.map((x) => x.id), ["b"]);
  assert.equal(gone.removed.id, "a");
  const back = board(gone, { type: "restored", planned: gone.removed });
  assert.deepEqual(back.plan.map((x) => x.id).sort(), ["a", "b"]);
  assert.equal(back.removed, null);
});

test("pick closes the open workout, and open clears the pick", () => {
  let s = startBoard("2027-01-04", [p("a", "2027-01-04")]);
  s = board(s, { type: "open", id: "a" });
  s = board(s, { type: "pick", workoutId: "w1" });
  assert.equal(s.open, null);
  assert.equal(s.picked, "w1");
  s = board(s, { type: "open", id: "a" });
  assert.equal(s.picked, null);
  assert.equal(s.open, "a");
});

test("focus moves the shown day", () => {
  const s = board(startBoard("2027-01-04", []), { type: "focus", day: "2027-03-01" });
  assert.equal(s.focus, "2027-03-01");
  assert.equal(s.today, "2027-01-04");
});
