// The coach's demo assistant: which question typed text means, and the weeks it sums up. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { daysFor, daysUntil, lastWeeks, latestNotes, matchQuestion, weekFrom } from "../src/lib/coaching/assistant.ts";

const entry = (day, kind, extra = {}) => ({
  id: day + kind, day, kind, status: "published", version: 1, libraryId: null, note: null,
  workout: kind === "workout" ? { name: day, notes: "", tags: [], items: [{ type: "step" }] } : null, ...extra,
});

test("typed questions find their answer in both languages", () => {
  for (const [text, want] of [
    ["what's planned this week?", "week"], ["sta je u planu ove nedelje?", "week"],
    ["is next week ready?", "next"], ["da li je sledeca nedelja spremna?", "next"],
    ["how were the last four weeks?", "load"], ["kakav je bio prosli mesec", "load"],
    ["when is the next race", "race"], ["kada je glavna trka?", "race"],
    ["notes from last week", "notes"], ["poslednje beleske", "notes"],
    ["kakav je ovaj trkac", null], ["hello", null],
  ]) assert.equal(matchQuestion(text, true), want, text);
  assert.equal(matchQuestion("who races next?", false), "races");
  assert.equal(matchQuestion("kome treba plan?", false), "plans");
  assert.equal(matchQuestion("poslednje beleske", false), null);
});

test("each question asks for its own days", () => {
  const today = "2026-12-23"; // Wednesday
  assert.deepEqual(daysFor("week", today), { from: "2026-12-21", to: "2026-12-27" });
  assert.deepEqual(daysFor("next", today), { from: "2026-12-28", to: "2027-01-03" });
  assert.deepEqual(daysFor("load", today), { from: "2026-11-23", to: "2026-12-20" });
  assert.equal(daysFor("race", today), null);
});

test("a week holds its own workouts in order, and counts drafts", () => {
  const plan = [entry("2026-12-27", "workout"), entry("2026-12-21", "workout", { status: "draft" }), entry("2026-12-28", "workout"), entry("2026-12-22", "rest")];
  const week = weekFrom(plan, "2026-12-21");
  assert.deepEqual(week.workouts.map((p) => p.day), ["2026-12-21", "2026-12-27"]);
  assert.equal(week.items.length, 2);
  assert.equal(week.drafts, 1);
  assert.deepEqual(lastWeeks(plan, "2026-12-23").map((w) => w.monday), ["2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"]);
});

test("notes come newest first, and race days are counted across the new year", () => {
  const note = (day) => entry(day, "note", { note: { title: day, text: "", private: false } });
  assert.deepEqual(latestNotes([note("2026-12-01"), note("2026-12-20"), entry("2026-12-21", "rest")]).map((n) => n.day), ["2026-12-20", "2026-12-01"]);
  assert.equal(daysUntil("2027-01-02", "2026-12-23"), 10);
});
