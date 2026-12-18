// Days, weeks and what a day shows (src/lib/coaching/days.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as D from "../src/lib/coaching/days.ts";
import * as W from "../src/lib/coaching/workout.ts";

test("days don't slip around midnight or when the clocks change", () => {
  assert.equal(D.todayIn(new Date("2026-12-17T23:30:00Z")), "2026-12-18");
  assert.equal(D.todayIn(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
  assert.equal(D.addDays("2027-03-27", 2), "2027-03-29");
  assert.equal(D.addDays("2026-10-24", 2), "2026-10-26");
  assert.equal(D.mondayOf("2027-03-28"), "2027-03-22");
  assert.deepEqual(D.weekOf("2026-12-17").at(0), "2026-12-14");
  assert.equal(D.weekOf("2026-12-31").at(-1), "2027-01-03");
  assert.deepEqual(D.monthGrid("2026-12-17"), { from: "2026-11-30", to: "2027-01-03" });
});

test("only real dates count as days", () => {
  for (const x of ["2026-02-30", "2026-2-3", "17.12.2026", "", null, 5]) assert.equal(D.isDay(x), false, String(x));
  assert.equal(D.isDay("2028-02-29"), true);
});

const run = (id, day, status, seconds = 2700) => ({ id, day, status, kind: "workout", version: 1, libraryId: null,
  note: null, workout: { name: "Lagano", notes: "", tags: [], items: [{ type: "step", kind: "run", length: { by: "time", seconds }, terrain: "any" }] } });
const rest = (id, day, status) => ({ id, day, status, kind: "rest", version: 1, libraryId: null, workout: null, note: null });
const note = (id, day, status, priv = false) => ({ id, day, status, kind: "note", version: 1, libraryId: null, workout: null,
  note: { title: "Podigni broj", text: "", private: priv } });

test("workout, rest and not planned are three different things", () => {
  const views = D.dayViews(["2026-12-14", "2026-12-15", "2026-12-16"],
    [rest("r1", "2026-12-14", "published"), rest("r2", "2026-12-15", "published"), run("w", "2026-12-15", "draft")]);
  assert.deepEqual(views.map((v) => v.kind), ["rest", "workouts", "none"]);
});

test("a week adds up, and counts its drafts", () => {
  const load = D.weekLoad([run("a", "2026-12-15", "published"), run("b", "2026-12-17", "draft", 600), rest("r", "2026-12-18", "draft")]);
  assert.equal(W.totals(load.items).seconds, 3300);
  assert.deepEqual(load.drafts.map((x) => x.id), ["b", "r"]);
});

test("notes and races sit beside the day, and private notes are never drafts", () => {
  const race = { id: "x", raceId: null, name: "Jablanik Trail", day: "2026-12-16", km: 17.5, climb: 900, note: "", main: true };
  const [a, b] = D.dayViews(["2026-12-15", "2026-12-16"], [note("n", "2026-12-15", "draft"), rest("r", "2026-12-16", "published")], [race]);
  assert.deepEqual([a.kind, a.notes.length, b.kind, b.races[0].name], ["none", 1, "rest", "Jablanik Trail"]);
  assert.deepEqual(D.weekLoad([note("s", "2026-12-15", "draft"), note("p", "2026-12-15", "draft", true)]).drafts.map((x) => x.id), ["s"]);
  assert.equal(D.mainRace([{ ...race, main: false }]), null);
});

test("a race needs a name, a real day and a sensible distance", () => {
  const race = { raceId: null, name: " Jablanik Trail ", day: "2027-04-25", km: 17.5, climb: null, note: "Start 9:00" };
  assert.deepEqual(D.cleanRace(race), { ...race, name: "Jablanik Trail" });
  for (const wrong of [{ name: "" }, { day: "2027-02-30" }, { km: 0 }, { km: 401 }, { climb: -1 }, { note: "x".repeat(501) }])
    assert.equal(D.cleanRace({ ...race, ...wrong }), null);
});

test("a note needs a title", () => {
  assert.deepEqual(D.cleanNote({ title: " Trka sutra ", text: "", private: false }), { title: "Trka sutra", text: "", private: false });
  for (const wrong of [{ title: "" }, { title: "x".repeat(121) }, { text: "x".repeat(2001) }, { private: "da" }])
    assert.equal(D.cleanNote({ title: "Trka", text: "", private: false, ...wrong }), null);
});
