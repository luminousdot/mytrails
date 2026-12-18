// A race picked from mytrail.run follows the calendar's date. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { followListing } from "../src/lib/coaching/days.ts";

const race = (x) => ({ id: "r1", raceId: "itra-1", name: "Jablanik Trail", day: "2027-04-25", km: 30, climb: 1200, note: "", main: true, ...x });

test("a moved race takes the calendar's new date", () => {
  const [r] = followListing([race()], () => "2027-05-02");
  assert.equal(r.day, "2027-05-02");
  assert.equal(r.unlisted, undefined);
});
test("a race no longer listed keeps its saved details", () => {
  const [r] = followListing([race()], () => null);
  assert.equal(r.day, "2027-04-25");
  assert.equal(r.unlisted, true);
});
test("a race entered by hand is left alone", () => {
  const [r] = followListing([race({ raceId: null })], () => { throw new Error("not asked"); });
  assert.equal(r.day, "2027-04-25");
  assert.equal(r.unlisted, undefined);
});
