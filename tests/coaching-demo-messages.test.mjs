// The made-up conversation with a demo runner. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { demoMessages } from "../src/lib/coaching/demoMessages.ts";

const run = (n, extra) => ({ id: `r${n}`, day: `2026-12-${20 - n}`, workout: { name: `W${n}` }, outcome: "done", pain: "", note: "Super.", ...extra });

test("oldest first, about real runs, and only the latest waits for an answer", () => {
  const list = demoMessages([run(0, { pain: "Koleno, blago na spustu" }), run(1, { note: "" }), run(2), run(3, { outcome: "missed", note: "Prehlada, danas odmor." }), run(4), run(5)]);
  assert.deepEqual(list.map((m) => m.from), ["runner", "coach", "runner", "coach", "runner", "coach", "runner"]);
  assert.deepEqual(list.map((m) => m.day), [...list.map((m) => m.day)].sort());
  assert.equal(list.at(-1).text, "Super. Koleno, blago na spustu.");
  assert.equal(list.at(-1).run, "W0");
  assert.equal(new Set(list.map((m) => m.id)).size, list.length);
});

test("nothing to say without runs", () => assert.deepEqual(demoMessages([]), []));
