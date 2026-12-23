// Coaches approved by email before their first sign-in (src/lib/coaching/approved.ts). Run: npm test
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { addApprovedCoach, approvedCoachName } from "../src/lib/coaching/approved.ts";
import { isCoach } from "../src/lib/coaching/library.ts";

const dir = new URL("../db/coaching/", import.meta.url);
let db;
before(async () => {
  db = new PGlite();
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
});

test("only a listed address with a name is approved", () => {
  const list = " Zeljko@Example.test = Željko Test , noname@example.test=, broken@example.test, b@example.test=B";
  assert.equal(approvedCoachName("zeljko@example.test", list), "Željko Test");
  assert.equal(approvedCoachName("B@example.test", list), "B");
  for (const no of ["noname@example.test", "broken@example.test", "other@example.test", "ko@example.test", ""])
    assert.equal(approvedCoachName(no, list), null, no);
  assert.equal(approvedCoachName("zeljko@example.test", ""), null);
});

test("an approved coach is added once, and an ended one stays ended", async () => {
  assert.equal(await addApprovedCoach(db, "z", "Željko"), true);
  assert.equal(await isCoach(db, "z"), true);
  assert.equal(await addApprovedCoach(db, "z", "Drugo ime"), false);
  assert.equal((await db.query("select name from coaching_coaches where user_id = 'z'")).rows[0].name, "Željko");
  await db.query("update coaching_coaches set status = 'ended' where user_id = 'z'");
  assert.equal(await addApprovedCoach(db, "z", "Željko"), false);
  assert.equal(await isCoach(db, "z"), false);
});
