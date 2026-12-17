// Workouts in words, library search and the editor's fields. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as D from "../src/lib/coaching/describe.ts";
import * as F from "../src/lib/coaching/fields.ts";

const words = {
  decimal: ",", lap: "do lapa, ~{time}", climb: "{n} m uspona",
  kind: { warmup: "Zagrevanje", run: "Trčanje", recovery: "Lagano", rest: "Pauza", cooldown: "Hlađenje" },
  terrain: { any: "", flat: "po ravnom", up: "uzbrdo", down: "nizbrdo" },
};
const step = (length, extra = {}) => ({ type: "step", kind: "run", length, terrain: "any", ...extra });
const time = (seconds, extra) => step({ by: "time", seconds }, extra);

test("lengths read the way a coach writes them", () => {
  const say = (l) => D.lengthText(step(l), words);
  assert.equal(say({ by: "time", seconds: 20 }), "20 s");
  assert.equal(say({ by: "time", seconds: 300 }), "5 min");
  assert.equal(say({ by: "time", seconds: 330 }), "5:30 min");
  assert.equal(say({ by: "time", seconds: 2400, approx: true }), "~40 min");
  assert.equal(say({ by: "time", seconds: 7200 }), "2 h");
  assert.equal(say({ by: "time", seconds: 5400 }), "1:30 h");
  assert.equal(say({ by: "time", seconds: 4145 }), "1:09:05");
  assert.equal(say({ by: "distance", meters: 1500 }), "1,5 km");
  assert.equal(say({ by: "distance", meters: 400 }), "400 m");
  assert.equal(say({ by: "climb", meters: 150 }), "150 m uspona");
  assert.equal(say({ by: "lap", seconds: 240 }), "do lapa, ~4 min");
});

test("targets: one value, a range, effort that builds, terrain", () => {
  assert.equal(D.targetText(time(60, { rpe: { min: 5, max: 5 } }), words), "RPE 5");
  assert.equal(D.targetText(time(60, { rpe: { min: 5, max: 7 }, build: true }), words), "RPE 5 → 7");
  assert.equal(D.targetText(time(60, { rpe: { min: 6.5, max: 7 }, pace: { min: 320, max: 340 }, hr: { min: 140, max: 150 }, terrain: "up" }), words),
    "RPE 6,5–7 · 5:20–5:40 /km · 140–150 bpm · uzbrdo");
  assert.equal(D.targetText(time(60), words), "");
});

test("a workout in one line", () => {
  assert.equal(D.lineText([time(2400), { type: "repeat", times: 3, steps: [time(300), time(180)] }, time(300)], words), "40 min, 3 × (5 min + 3 min), 5 min");
});

test("search ignores accents and case, covers name, notes and tags, and needs every word", () => {
  const w = { name: "Planinska dužina", notes: "Hlađenje po ravnom", tags: ["brdo"], items: [] };
  for (const q of ["duzina", "DUŽINA", "hladjenje", "hladenje", "brdo plan", "  ", ""]) assert.equal(D.matches(w, q), true, q);
  for (const q of ["tempo", "duzina tempo"]) assert.equal(D.matches(w, q), false, q);
});

test("time fields take minutes, m:ss, h:mm:ss and seconds", () => {
  const ok = { "40": 2400, "1,5": 90, "1.5": 90, "5:30": 330, "1:09:00": 4140, "20 s": 20, "20s": 20, "20''": 20, "5 min": 300, "5'": 300, "2 h": 7200, " 10 ": 600 };
  for (const [text, seconds] of Object.entries(ok)) assert.equal(F.parseTime(text), seconds, text);
  for (const text of ["", "abc", "5:75", "-5", "5:3", "1:2:3:4"]) assert.equal(F.parseTime(text), null, text);
});

test("distance fields take km, or metres when written", () => {
  assert.deepEqual(["5", "1,5", "400 m", "1.5 km", "x", ""].map(F.parseDistance), [5000, 1500, 400, 1500, null, null]);
});

test("what a field shows reads back as the same value", () => {
  for (const s of [5, 20, 59, 60, 90, 300, 330, 3600, 4140, 4145, 86400]) assert.equal(F.parseTime(F.timeField(s)), s, String(s));
  for (const m of [10, 400, 1000, 1500, 21100, 200000]) assert.equal(F.parseDistance(F.distanceField(m, ",")), m, String(m));
});

const full = [
  { type: "step", kind: "warmup", length: { by: "lap", seconds: 1200 }, terrain: "flat" },
  { type: "repeat", times: 6, steps: [
    { type: "step", kind: "run", length: { by: "climb", meters: 150, estSeconds: 600 }, rpe: { min: 7, max: 8 }, build: true, terrain: "up", note: "Kratak korak" },
    { type: "step", kind: "recovery", length: { by: "time", seconds: 240, approx: true }, hr: { min: 120, max: 120 }, terrain: "down" }] },
  { type: "step", kind: "run", length: { by: "distance", meters: 1500 }, pace: { min: 320, max: 340 }, terrain: "any" },
];

test("opening a workout in the editor and saving it changes nothing", () => {
  const { items, errors } = F.readForm(F.toForm(full, ","));
  assert.deepEqual(errors, {});
  assert.deepEqual(items, full);
});

test("wrong values are named at their step and field, and nothing is returned", () => {
  const form = F.toForm(full, ",");
  form[1].steps[0].rpe = "11";
  form[1].steps[0].value = "";
  form[2].pace = "brzo";
  form[0].hr = "20";
  const { items, errors } = F.readForm(form);
  assert.equal(items, null);
  assert.deepEqual(errors, {
    [form[1].steps[0].key]: ["value", "rpe"], [form[2].key]: ["pace"], [form[0].key]: ["hr"],
  });
});

test("ranges accept any dash and either order", () => {
  const form = F.toForm([full[2]], ",");
  Object.assign(form[0], { pace: "5:40 – 5:20", rpe: "5-7", hr: "" });
  const { items } = F.readForm(form);
  assert.deepEqual([items[0].pace, items[0].rpe, items[0].hr], [{ min: 320, max: 340 }, { min: 5, max: 7 }, undefined]);
});

test("editor steps move, copy and go away, in and out of repeats", () => {
  const form = F.toForm(full, ",");
  const [a, rep, c] = form;
  const [up, down] = rep.steps;
  const keys = (f) => f.map((i) => i.key);
  assert.deepEqual(keys(F.editList(form, c.key, "up")), [a.key, c.key, rep.key]);
  assert.deepEqual(keys(F.editList(form, a.key, "up")), keys(form));
  assert.deepEqual(keys(F.editList(form, down.key, "up")[1].steps), [down.key, up.key]);
  const copied = F.editList(form, rep.key, "duplicate");
  assert.equal(copied.length, 4);
  assert.equal(new Set(copied.flatMap((i) => [i.key, ...(i.steps ?? []).map((s) => s.key)])).size, 8);
  assert.deepEqual(F.readForm(copied).items[2], full[1]);
  const left = F.editList(F.editList(form, up.key, "remove"), down.key, "remove");
  assert.deepEqual(keys(left), [a.key, c.key]);
});
