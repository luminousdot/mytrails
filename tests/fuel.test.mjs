// The fuel plan maths, held to the numbers of the Trail Station calculator it
// was ported from (its tests and the 6:00 fixture), plus the race-page estimates.
// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as F from "../src/lib/fuel.ts";

const BASE = { dur: 6, wtKg: 70, cond: "moderate", tol: 75, sweat: null };
const st = (over = {}) => ({ ...BASE, ...over });

test("compute baseline", () => {
  assert.deepEqual(F.compute(st()), { carbHr: 75, fluidHr: 600, saltHr: 600, saltConc: 1000 });
});

test("blocks and totals for 6:00 match the calculator's fixture", () => {
  const { blocks, totals } = F.plan(st());
  assert.deepEqual(blocks.map((b) => b.carb), [75, 75, 75, 75, 68, 55]);
  assert.deepEqual(blocks.map((b) => b.phase), ["mix", "mix", "mix", "mix", "food", "liquid"]);
  for (const b of blocks) {
    assert.equal(b.fluid, 600);
    assert.equal(b.salt, 600);
  }
  assert.deepEqual(totals, { carb: 423, fluid: 3600, salt: 3600, kcal: 1692 });
  assert.equal(F.lastHourRate(blocks), 55);
  assert.equal(F.fmtTime(F.taperStart(6)), "4:00");
});

test("no taper at 4:00", () => {
  const { blocks } = F.plan(st({ dur: 4 }));
  assert.equal(F.isTapered(4), false);
  for (const b of blocks) assert.equal(b.factor, 1);
});

test("partial last block for 5:30", () => {
  const { blocks, totals } = F.plan(st({ dur: 5.5 }));
  assert.equal(blocks.length, 6);
  assert.equal(blocks[5].partial, true);
  assert.equal(blocks[5].span, 0.5);
  assert.equal(blocks[5].fluid, 300);
  const carb = blocks.reduce((s, b) => s + b.carb, 0);
  assert.equal(totals.carb, carb);
  assert.equal(totals.kcal, carb * 4);
});

test("hot heavy athlete and sweat override", () => {
  const r = F.compute(st({ cond: "hot", wtKg: 100 }));
  assert.equal(r.fluidHr, 900);
  assert.equal(r.saltHr, 950);
  assert.equal(F.compute(st({ sweat: 900 })).fluidHr, 900);
});

test("fmtTime", () => {
  assert.equal(F.fmtTime(6), "6:00");
  assert.equal(F.fmtTime(5.5), "5:30");
  assert.equal(F.fmtTime(7.999), "8:00");
});

test("constants unchanged", () => {
  assert.equal(F.GEL_G, 24);
  assert.equal(F.BOTTLE_ML, 500);
  assert.deepEqual(F.TAPER, { minDur: 5, start: 2 / 3, floor: 0.65 });
  assert.deepEqual(F.COND.hot, { fluid: 800, sodium: 850 });
});

test("finish time estimate grows with distance, climb and level", () => {
  const flat = F.estimateHours(21, 0, "steady");
  const hilly = F.estimateHours(21, 1000, "steady");
  assert.ok(hilly > flat);
  assert.ok(F.estimateHours(21, 1000, "relaxed") > hilly);
  assert.ok(F.estimateHours(21, 1000, "fast") < hilly);
  // A trail marathon with 2,000 m of climb lands mid-pack, 6 to 9 hours.
  const mara = F.estimateHours(42, 2000, "steady");
  assert.ok(mara >= 6 && mara <= 9, String(mara));
  // Quarter hours, inside the planner's range.
  assert.equal((mara * 4) % 1, 0);
  assert.equal(F.estimateHours(300, 15000, "relaxed"), F.DUR_MAX);
  assert.equal(F.estimateHours(1, 0, "fast"), F.DUR_MIN);
});

test("conditions from the month and altitude", () => {
  assert.equal(F.conditionsFor("2027-01-15"), "cool");
  assert.equal(F.conditionsFor("2027-05-10"), "moderate");
  assert.equal(F.conditionsFor("2027-07-10"), "hot");
  assert.equal(F.conditionsFor("2027-07-10", 2100), "moderate");
  assert.equal(F.conditionsFor("2027-09-10", 2100), "cool");
});

test("clockAt", () => {
  assert.equal(F.clockAt("08:00", 6.5), "14:30");
  assert.equal(F.clockAt("22:00", 3), "01:00");
});
