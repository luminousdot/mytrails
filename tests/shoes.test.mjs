// The shoe finder's data and matching (src/lib/shoes.ts). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../src/lib/shoes.ts";

const A = { terrain: "mixed", distance: "long", feel: "balanced", drop: "any", priority: "light" };

test("every shoe's drop matches its stack", () => {
  for (const s of S.SHOES) assert.ok(Math.abs(s.heelMm - s.foreMm - s.dropMm) < 0.6, s.id);
});

test("shortlist is three shoes from three brands", () => {
  const list = S.shortlist(A);
  assert.equal(list.length, 3);
  assert.equal(new Set(list.map((x) => x.shoe.brand)).size, 3);
});

test("mud picks mud shoes", () => {
  const ids = S.shortlist({ ...A, terrain: "mud", priority: "stable" }).map((x) => x.shoe.id);
  assert.ok(ids.includes("salomon-speedcross-6") || ids.includes("icebug-jarv-rb9x"), ids.join());
});

test("roomy asks bring the Lone Peak", () => {
  const ids = S.shortlist({ ...A, priority: "roomy", drop: "low" }).map((x) => x.shoe.id);
  assert.ok(ids.includes("altra-lone-peak-9"), ids.join());
});

test("smooth ultra, cushioned, gets a max-cushion shoe first", () => {
  const top = S.shortlist({ terrain: "smooth", distance: "ultra", feel: "cushioned", drop: "any", priority: "light" })[0].shoe;
  assert.ok(top.ratings.cushion === 5, top.id);
});
