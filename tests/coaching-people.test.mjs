// Invites, links, profiles and races (src/lib/coaching/people.ts, person.ts),
// run on an in-memory Postgres. Run: npm test
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as P from "../src/lib/coaching/people.ts";
import { cleanProfile } from "../src/lib/coaching/person.ts";

const dir = new URL("../db/coaching/", import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");

let db;
before(async () => {
  db = new PGlite();
  await db.exec(sql);
});
beforeEach(async () => {
  const tables = (await db.query("select tablename from pg_tables where tablename like 'coaching_%'")).rows.map((r) => r.tablename);
  await db.exec(`truncate ${tables.join(", ")}`);
  await db.exec("insert into coaching_coaches (user_id, name) values ('z', 'Željko'), ('y', 'Jovana')");
});

const join = (hash, athleteId, extra = {}) => P.acceptInvite(db, { hash, athleteId, consent: "2026-12-18",
  profile: { name: "Vlada", hours: "4-6", days: [1, 3, 5], injuries: "" }, race: null, ai: false, ...extra });
const race = { raceId: "itra-1", name: "Jablanik Trail", day: "2027-04-25", km: 17.5, climb: 900, note: "Cilj ispod 2:30" };
const invite = async (coach = "z") => { const t = P.newToken(); return { ...t, ...(await P.createInvite(db, coach, t.hash)) }; };

test("a profile needs a name, and days are each 0 to 6 once", () => {
  const p = { name: " Vlada ", hours: "4-6", days: [5, 1, 3], injuries: " koleno " };
  assert.deepEqual(cleanProfile(p), { name: "Vlada", hours: "4-6", days: [1, 3, 5], injuries: "koleno" });
  assert.deepEqual(cleanProfile({ name: "Vlada" }), { name: "Vlada", hours: null, days: [], injuries: "" });
  for (const wrong of [{ name: "" }, { name: "x".repeat(81) }, { hours: "10" }, { days: [1, 1] }, { days: [7] }, { days: [1.5] },
    { injuries: "x".repeat(1001) }])
    assert.equal(cleanProfile({ ...p, ...wrong }), null, JSON.stringify(wrong));
});

test("an invite joins one runner, and sending it again is harmless", async () => {
  const i = await invite();
  assert.deepEqual(await P.viewInvite(db, i.hash, null), { kind: "open", coachName: "Željko" });
  assert.equal(await join(i.hash, "v"), "joined");
  assert.equal(await join(i.hash, "v"), "joined");
  assert.equal(await join(i.hash, "m"), "gone");
  assert.equal((await P.listAthletes(db, "z")).length, 1);
  assert.equal((await P.viewInvite(db, i.hash, "v")).kind, "mine");
  assert.equal((await P.viewInvite(db, i.hash, "m")).kind, "gone");
});

test("the token itself is never stored", async () => {
  const i = await invite();
  const { rows } = await db.query("select row_to_json(i)::text as all from coaching_invites i");
  assert.equal(rows[0].all.includes(i.token), false);
  assert.equal(P.hashToken(i.token), i.hash);
});

test("expired, cancelled and ended coach: gone", async () => {
  const [a, b, c] = [await invite(), await invite(), await invite("y")];
  await db.query("update coaching_invites set expires_at = now() - interval '1 minute' where id = $1", [a.id]);
  assert.equal(await P.cancelInvite(db, "y", b.id), false, "not their invite");
  assert.equal(await P.cancelInvite(db, "z", b.id), true);
  await db.query("update coaching_coaches set status = 'ended' where user_id = 'y'");
  for (const i of [a, b, c]) {
    assert.equal((await P.viewInvite(db, i.hash, "v")).kind, "gone");
    assert.equal(await join(i.hash, "v"), "gone");
  }
});

test("a coach can look at their own invite without using it up", async () => {
  const i = await invite();
  assert.equal((await P.viewInvite(db, i.hash, "z")).kind, "own");
  assert.equal(await join(i.hash, "z"), "own");
  assert.equal(await join(i.hash, "v"), "joined");
});

test("one coach at a time, and the second invite isn't spent", async () => {
  const [a, b] = [await invite("z"), await invite("y")];
  await join(a.hash, "v");
  assert.equal(await join(b.hash, "v"), "has-coach");
  assert.equal((await P.viewInvite(db, b.hash, "m")).kind, "open");
  assert.equal(await P.endCoaching(db, { athleteId: "v" }), true);
  assert.equal(await join(b.hash, "v"), "joined");
});

test("when either side ends it, the coach loses access and the runner keeps their data", async () => {
  for (const by of [{ athleteId: "v" }, { coachId: "z", athleteId: "v" }]) {
    await join((await invite()).hash, "v");
    assert.equal((await P.getAthlete(db, "z", "v")).profile.name, "Vlada");
    assert.equal(await P.endCoaching(db, by), true);
    assert.equal(await P.getAthlete(db, "z", "v"), null);
    assert.deepEqual(await P.listAthletes(db, "z"), []);
    assert.equal(await P.saveRace(db, { athleteId: "v", coachId: "z" }, { ...race, main: false }), null);
    const me = await P.getMe(db, "v");
    assert.equal(me.profile.name, "Vlada");
    assert.equal(me.coach, null);
  }
});

test("another coach reaches nothing", async () => {
  await join((await invite()).hash, "v");
  assert.equal(await P.getAthlete(db, "y", "v"), null);
  assert.equal(await P.endCoaching(db, { coachId: "y", athleteId: "v" }), false);
});

test("races: several, one main, the coach only while coaching", async () => {
  await join((await invite()).hash, "v", { race });
  const { main, id, ...joined } = (await P.getAthlete(db, "z", "v")).race;
  assert.deepEqual(joined, race, "keeps its day");
  const rtanj = await P.saveRace(db, { athleteId: "v", coachId: "z" }, { ...race, name: "Rtanj", day: "2027-03-14", main: false });
  await P.saveRace(db, { athleteId: "v" }, { ...rtanj, main: true });
  assert.deepEqual((await P.listRaces(db, { athleteId: "v" })).filter((x) => x.main).map((x) => x.name), ["Rtanj"]);
  assert.equal(await P.saveRace(db, { athleteId: "v", coachId: "y" }, { ...race, main: false }), null);
  assert.equal(await P.removeRace(db, { athleteId: "v", coachId: "y" }, rtanj.id), false);
  assert.equal(await P.removeRace(db, { athleteId: "v" }, rtanj.id), true);
  assert.equal((await P.listRaces(db, { athleteId: "v", coachId: "z" })).length, 1);
});

test("the assistant consent is separate and can be withdrawn", async () => {
  await join((await invite()).hash, "v");
  assert.equal((await P.getAthlete(db, "z", "v")).ai, false);
  assert.equal(await P.setAiConsent(db, "v", true), true);
  assert.notEqual((await P.getMe(db, "v")).coach.aiConsentedAt, null);
  await P.setAiConsent(db, "v", false);
  assert.equal((await P.getAthlete(db, "z", "v")).ai, false);
});

test("a demo runner belongs to one coach and leaves nothing behind", async () => {
  const id = await P.addDemo(db, "z");
  assert.equal((await P.getAthlete(db, "z", id)).demo, true);
  assert.notEqual((await P.getAthlete(db, "z", id)).race, null);
  assert.equal(await P.getAthlete(db, "y", id), null);
  await P.endCoaching(db, { coachId: "z", athleteId: id });
  assert.equal((await db.query("select 1 from coaching_races where athlete_id = $1", [id])).rows.length, 0);
});
