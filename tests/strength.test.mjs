// The leg strength tool's rules (src/lib/strength.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../src/lib/strength.ts";
import * as T from "../src/lib/trail-tools.ts";

const plan = (today, d, km) => ({ blocks: T.seasonBlocks(today, d, km), recoverWeeks: T.phaseWeeks(km).recover });

test("full session doses", () => {
  const f = S.sessionFor("full", 3);
  assert.deepEqual(f.map((i) => i.id), ["warmup", "stepup", "stepdown", "rdl", "calf", "balance"]);
  assert.deepEqual(f.find((i) => i.id === "stepup"), { id: "stepup", sets: 3, reps: 6, unit: "repsPerLeg", weighted: true });
  assert.equal(f.find((i) => i.id === "stepdown").downSeconds, 3);
  assert.equal(f.find((i) => i.id === "rdl").reps, 8);
  assert.equal(f.find((i) => i.id === "calf").reps, 10);
  assert.deepEqual(f.find((i) => i.id === "balance"), { id: "balance", sets: 1, reps: 30, unit: "secondsPerSide", weighted: false });
  assert.deepEqual(f.find((i) => i.id === "warmup"), { id: "warmup", sets: 1, reps: 2, unit: "minutes", weighted: false });
});

test("peak uses 2 sets on full; short is always 2 sets of step-downs and calf raises", () => {
  assert.ok(S.sessionFor("full", 2).filter((i) => i.weighted).every((i) => i.sets === 2));
  const s = S.sessionFor("short", 3);
  assert.deepEqual(s.map((i) => [i.id, i.sets, i.reps]), [["stepdown", 2, 6], ["calf", 2, 10]]);
});

test("no races, or a race with no km, is off season", () => {
  assert.deepEqual(S.seasonFor("2026-12-12", [], plan), { race: null, phase: null, daysToRace: null, daysSinceRace: null });
  assert.equal(S.seasonFor("2026-12-12", [{ id: "x", date: "2027-04-25", km: 0 }], plan).race, null);
  assert.deepEqual(S.adviceFor(S.seasonFor("2026-12-12", [], plan)), { target: 2, extra: 1, version: "full", sets: 3, raceWeek: false, rest: false });
});

test("picks the next race and its phase", () => {
  const races = [{ id: "jab", date: "2027-04-25", km: 34 }, { id: "div", date: "2027-03-07", km: 15 }];
  const s = S.seasonFor("2026-12-12", races, plan);
  assert.equal(s.race.id, "div");
  assert.equal(s.phase, "base");
  assert.equal(s.daysToRace, 85);
});

test("race week and the day after a race", () => {
  const r = [{ id: "div", date: "2027-03-07", km: 15 }, { id: "jab", date: "2027-04-25", km: 34 }];
  const week = S.seasonFor("2027-03-02", r, plan);
  assert.equal(week.phase, "race");
  assert.equal(S.adviceFor(week).raceWeek, true);
  assert.equal(S.adviceFor(week).target, 0);
  const after = S.seasonFor("2027-03-08", r, plan);
  assert.equal(after.race.id, "div");
  assert.equal(after.phase, "recover");
  assert.equal(after.daysSinceRace, 1);
  assert.deepEqual(S.adviceFor(after), { target: 0, extra: 0, version: "short", sets: 2, raceWeek: false, rest: true });
  const later = S.seasonFor("2027-03-16", r, plan); // 9 days after, still within 2 recovery weeks
  assert.deepEqual(S.adviceFor(later), { target: 1, extra: 0, version: "short", sets: 2, raceWeek: false, rest: false });
  assert.equal(S.seasonFor("2027-03-22", r, plan).race.id, "jab"); // recovery over
});

test("advice per phase", () => {
  const at = (phase) => S.adviceFor({ race: { id: "x", date: "2027-06-01", km: 50 }, phase, daysToRace: 30, daysSinceRace: null });
  assert.deepEqual(at("build"), { target: 2, extra: 0, version: "full", sets: 3, raceWeek: false, rest: false });
  assert.deepEqual(at("peak"), { target: 2, extra: 0, version: "full", sets: 2, raceWeek: false, rest: false });
  assert.deepEqual(at("taper"), { target: 1, extra: 0, version: "short", sets: 2, raceWeek: false, rest: false });
  assert.deepEqual(at("base"), { target: 2, extra: 1, version: "full", sets: 3, raceWeek: false, rest: false });
});

test("weeks start on Monday, across months and years", () => {
  assert.equal(S.weekStart("2026-12-12"), "2026-12-07");
  assert.equal(S.weekStart("2026-12-07"), "2026-12-07");
  assert.equal(S.weekStart("2027-01-03"), "2026-12-28");
  const log = { weights: {}, sessions: [
    { date: "2026-12-27", version: "full", sets: 3, weights: {}, clean: [] },
    { date: "2026-12-28", version: "short", sets: 2, weights: {}, clean: [] },
    { date: "2027-01-02", version: "full", sets: 3, weights: {}, clean: [] },
  ] };
  assert.equal(S.sessionsThisWeek(log, "2027-01-03"), 2);
});

test("add-weight hint looks at the last two sessions that included the exercise", () => {
  const s = (date, version, clean) => ({ date, version, sets: 3, weights: {}, clean });
  const log = { weights: {}, sessions: [s("2026-12-01", "full", ["rdl", "calf"]), s("2026-12-03", "short", ["calf"]), s("2026-12-05", "full", ["rdl"])] };
  assert.equal(S.addWeightHint(log, "rdl"), true); // 12-01 and 12-05 both clean; the short one skipped it
  assert.equal(S.addWeightHint(log, "calf"), false); // 12-05 included calf and wasn't clean
  assert.equal(S.addWeightHint({ weights: {}, sessions: [s("2026-12-05", "full", ["rdl"])] }, "rdl"), false);
});

test("sanitizeLog cleans or rejects", () => {
  assert.equal(S.sanitizeLog(null), null);
  assert.equal(S.sanitizeLog({ weights: "x", sessions: [] }), null);
  const many = Array.from({ length: 250 }, () => ({ date: "2026-12-01", version: "full", sets: 3, weights: {}, clean: [] }));
  assert.equal(S.sanitizeLog({ weights: {}, sessions: many }).sessions.length, 200);
  const dirty = { weights: { rdl: 16, bogus: 5, calf: "9", stepup: -3, stepdown: 900 }, sessions: [
    { date: "2026-12-01", version: "full", sets: 3, weights: { rdl: 16 }, clean: ["rdl", "nope"] },
    { date: "yesterday", version: "full", sets: 3, weights: {}, clean: [] },
    { date: "2026-12-02", version: "huge", sets: 3, weights: {}, clean: [] },
  ] };
  assert.deepEqual(S.sanitizeLog(dirty), { weights: { rdl: 16 }, sessions: [{ date: "2026-12-01", version: "full", sets: 3, weights: { rdl: 16 }, clean: ["rdl"] }] });
});

test("a multi-day race is race week until it ends, and recovery counts from the last day", () => {
  const r = [{ id: "multi", date: "2026-12-11", end: "2026-12-13", km: 50 }];
  const during = S.seasonFor("2026-12-12", r, plan);
  assert.equal(during.race.id, "multi");
  assert.equal(during.phase, "race");
  assert.equal(S.adviceFor(during).rest, false);
  const after = S.seasonFor("2026-12-14", r, plan);
  assert.equal(after.phase, "recover");
  assert.equal(after.daysSinceRace, 1);
});

test("appendSession adds to the stored log instead of replacing it", () => {
  const stored = { weights: { rdl: 20 }, sessions: [{ date: "2026-12-10", version: "full", sets: 3, weights: { rdl: 20 }, clean: [] }] };
  const fromPhone = { date: "2026-12-12", version: "short", sets: 2, weights: { calf: 4 }, clean: ["calf"] };
  const out = S.appendSession(stored, fromPhone);
  assert.equal(out.sessions.length, 2);
  assert.deepEqual(out.weights, { rdl: 20, calf: 4 });
  assert.equal(S.appendSession(stored, { date: "nope" }), null);
});

test("ownRace keeps a valid date and distance and rejects anything else", () => {
  assert.deepEqual(S.ownRace({ date: "2027-03-14", km: 42 }), { id: "own", date: "2027-03-14", km: 42 });
  assert.equal(S.ownRace({ date: "2027-02-30", km: 42 }), null);
  assert.equal(S.ownRace({ date: "2027-03-14", km: 0 }), null);
  assert.equal(S.ownRace({ date: "2027-03-14", km: 900 }), null);
  assert.equal(S.ownRace("junk"), null);
  const season = S.seasonFor("2027-03-10", [S.ownRace({ date: "2027-03-14", km: 42 })], plan);
  assert.equal(season.race.id, "own");
  assert.equal(season.phase, "race");
});
