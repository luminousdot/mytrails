// What the email report accepts from the browser (src/lib/tool-inputs.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { clean, validEmail } from "../src/lib/tool-inputs.ts";

const PACE = { tool: "pace", slug: "", dist: 0, km: 25, gain: 1000, terrain: "mixed", mode: "time", pace: "6:30", goal: "4:00", aid: null };

test("a valid answer set comes back as is", () => {
  assert.deepEqual(clean(PACE), PACE);
  const shoes = { tool: "shoes", answers: { terrain: "mud", distance: "ultra", feel: "ground", drop: "low", priority: "value" } };
  assert.deepEqual(clean(shoes), shoes);
});

test("out of range or unknown values are refused", () => {
  assert.equal(clean({ ...PACE, km: 9999 }), null);
  assert.equal(clean({ ...PACE, terrain: "lava" }), null);
  assert.equal(clean({ ...PACE, slug: "../etc" }), null);
  assert.equal(clean({ tool: "season", slug: "a", dist: 0, others: Array(21).fill("b") }), null);
  assert.equal(clean({ tool: "shoes", answers: { terrain: "mixed" } }), null);
  assert.equal(clean({ tool: "nope" }), null);
  assert.equal(clean(null), null);
});

test("extra fields are dropped", () => {
  assert.equal("html" in clean({ ...PACE, html: "<b>spam</b>" }), false);
});

test("email check", () => {
  assert.ok(validEmail("runner@example.com"));
  assert.ok(!validEmail("runner@example"));
  assert.ok(!validEmail("a b@example.com"));
});
