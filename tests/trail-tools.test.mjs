// The free runner tools' maths (src/lib/trail-tools.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../src/lib/trail-tools.ts";

test("steepness and its classes", () => {
  assert.equal(T.steepness(25, 1000), 40);
  assert.equal(T.steepness(0, 1000), null);
  assert.equal(T.steepnessClass(10), "runnable");
  assert.equal(T.steepnessClass(20), "rolling");
  assert.equal(T.steepnessClass(40), "hilly");
  assert.equal(T.steepnessClass(60), "mountain");
});

test("finish from flat pace, short race", () => {
  const e = T.finishFromPace({ km: 25, gainM: 1000, flatPace: 6, terrain: "smooth" });
  assert.equal(e.effortKm, 35);
  assert.equal(Math.round(e.likely), 210); // 35 km × 6 min, no fatigue, no aid
  assert.ok(e.good < e.likely && e.likely < e.tough);
});

test("goal pace is the inverse of the finish time", () => {
  const i = { km: 70, gainM: 4000, terrain: "technical", aidMin: 20 };
  const e = T.finishFromPace({ ...i, flatPace: 6.5 });
  assert.ok(Math.abs(T.paceForGoal(e.likely, i) - 6.5) < 1e-9);
});

test("aid time only past a marathon", () => {
  assert.equal(T.defaultAidMinutes(42), 0);
  assert.equal(T.defaultAidMinutes(100), 30);
});

test("ITRA index: half the index, twice the time", () => {
  const a = T.finishFromIndex(30, 1500, 800, 0).likely;
  const b = T.finishFromIndex(30, 1500, 400, 0).likely;
  assert.ok(Math.abs(b / a - 2) < 1e-9);
});

test("clock helpers", () => {
  assert.equal(T.hm(375.4), "6:15");
  assert.equal(T.mss(6.5), "6:30");
  assert.equal(T.mss(5.999), "6:00");
  assert.equal(T.parseClock("6:30"), 6.5);
  assert.equal(T.parseClock("5"), 5);
  assert.equal(T.parseClock("5:75"), null);
  assert.equal(T.parseClock("abc"), null);
});

test("season blocks count back from race day", () => {
  const b = T.seasonBlocks("2027-01-01", "2027-06-12", 60);
  assert.deepEqual(b.map((x) => x.phase), ["base", "build", "peak", "taper", "race", "recover"]);
  assert.equal(b[0].start, "2027-01-01");
  assert.equal(b[3].end, "2027-06-11");
  // blocks touch with no gaps
  for (let i = 1; i < 4; i++) assert.equal(T.daysBetween(b[i - 1].end, b[i].start), 1);
});

test("short run-up drops base first", () => {
  const b = T.seasonBlocks("2027-05-01", "2027-06-12", 60);
  assert.equal(b[0].phase, "build");
  assert.equal(b[0].start, "2027-05-01");
});

test("other races in the plan", () => {
  const b = T.seasonBlocks("2027-01-01", "2027-06-12", 60);
  assert.equal(T.otherRaceFit(b, "2027-06-08", 20, "2027-06-12"), "clash");
  assert.equal(T.otherRaceFit(b, "2027-06-01", 20, "2027-06-12"), "tight");
  assert.equal(T.otherRaceFit(b, "2027-02-10", 50, "2027-06-12"), "good");
  assert.equal(T.otherRaceFit(b, "2027-04-10", 21, "2027-06-12"), "tune-up");
  assert.equal(T.otherRaceFit(b, "2027-09-10", 21, "2027-06-12"), "after");
});

// The coach's calendar names a week's phase, counted back from the main race.
test("weekPhase: the phase of a week before a race 18 weeks away", () => {
  const today = "2026-12-18", race = "2027-04-25"; // a 30 km race on a Sunday
  assert.equal(T.weekPhase(today, race, 30, "2026-12-14"), "base"); // this week
  assert.equal(T.weekPhase(today, race, 30, "2027-04-19"), "taper"); // race week
  assert.equal(T.weekPhase(today, race, 30, "2027-03-29"), "peak");
});
test("weekPhase: none for past weeks, after the race, or when it has passed", () => {
  assert.equal(T.weekPhase("2026-12-18", "2027-04-25", 30, "2026-12-07"), null);
  assert.equal(T.weekPhase("2026-12-18", "2027-04-25", 30, "2027-04-26"), null);
  assert.equal(T.weekPhase("2026-12-18", "2026-12-10", 30, "2026-12-14"), null);
});
test("weekPhase: a race tomorrow puts this week in the taper", () => {
  assert.equal(T.weekPhase("2026-12-18", "2026-12-19", 30, "2026-12-14"), "taper");
});
