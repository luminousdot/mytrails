// Messages, reactions and the unread mark (src/lib/coaching/messages.ts), run on an in-memory Postgres. Run: npm test
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as M from "../src/lib/coaching/messages.ts";
import * as P from "../src/lib/coaching/people.ts";
import * as N from "../src/lib/coaching/plan.ts";
import { cleanText, MAX_MESSAGE } from "../src/lib/coaching/talk.ts";

const dir = new URL("../db/coaching/", import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
let db;
const join = async (coach, athlete, since = "2026-12-10T12:00Z") => {
  const t = P.newToken();
  await P.createInvite(db, coach, t.hash);
  await P.acceptInvite(db, { hash: t.hash, athleteId: athlete, consent: "x", profile: { name: athlete.toUpperCase(), hours: null, days: [], injuries: "" }, race: null, ai: false });
  await db.query("update coaching_links set started_at = $2 where athlete_id = $1 and ended_at is null", [athlete, since]);
};
before(async () => { db = new PGlite(); await db.exec(sql); });
beforeEach(async () => {
  const tables = (await db.query("select tablename from pg_tables where tablename like 'coaching_%'")).rows.map((r) => r.tablename);
  await db.exec(`truncate ${tables.join(", ")}`);
  await db.exec("insert into coaching_coaches (user_id, name) values ('z', 'Željko'), ('y', 'Jovana')");
  await join("z", "v");
  await join("y", "m");
});
const coach = { coachId: "z", athleteId: "v" }, runner = { athleteId: "v" };
const say = (who, text, runId = null, id = crypto.randomUUID()) => M.sendMessage(db, who, { id, text, runId });
const ran = async (athlete, day) => (await db.query(
  `insert into coaching_runs (athlete_id, day, workout, outcome, effort) values ($1, $2, '{"name":"Dužina","items":[]}', 'done', 5) returning id`, [athlete, day])).rows[0].id;
const texts = (c) => c.messages.map((m) => `${m.from}: ${m.text}`);

test("text is trimmed, and too long or empty is refused", () => {
  assert.equal(cleanText("  Zdravo\n"), "Zdravo");
  assert.equal(cleanText("  "), null);
  assert.equal(cleanText("💪".repeat(MAX_MESSAGE))?.length, MAX_MESSAGE * 2);
  assert.equal(cleanText("x".repeat(MAX_MESSAGE + 1)), null);
});

test("both sides see one conversation, and nobody else does", async () => {
  await say(coach, "Kako je bilo?");
  await say(runner, "Super");
  assert.deepEqual(texts(await M.conversation(db, coach)), ["coach: Kako je bilo?", "runner: Super"]);
  assert.deepEqual(await M.conversation(db, coach), await M.conversation(db, runner));
  assert.equal(await M.conversation(db, { coachId: "y", athleteId: "v" }), null);
  assert.equal(await M.readUpTo(db, { coachId: "y", athleteId: "v" }, 0), null);
  assert.equal(await say({ coachId: "y", athleteId: "v" }, "Ne"), null);
  assert.deepEqual((await M.conversation(db, { athleteId: "m" })).messages, []);
});

test("the same id is stored once, and can't fetch someone else's message", async () => {
  const id = crypto.randomUUID();
  const first = await say(runner, "Jednom", null, id), again = await say(runner, "Jednom", null, id);
  assert.deepEqual([first.fresh, again.fresh, again.message.id], [true, false, id]);
  assert.equal((await M.conversation(db, runner)).messages.length, 1);
  assert.equal(await say({ athleteId: "m" }, "Tuđe", null, id), null);
  assert.equal(await say(coach, "Tuđe", null, id), null);
});

test("unread counts only the other side's, until read", async () => {
  const a = await say(coach, "1");
  await say(coach, "2");
  await say(runner, "3");
  assert.deepEqual(await M.unread(db, "v"), { mine: 2, runners: {} });
  assert.deepEqual(await M.unread(db, "z"), { mine: 0, runners: { v: 1 } });
  assert.deepEqual(await M.unread(db, "y"), { mine: 0, runners: {} });
  const next = await M.readUpTo(db, runner, a.message.seq);
  assert.deepEqual(next.messages.map((m) => m.text), ["2", "3"]);
  assert.equal((await M.unread(db, "v")).mine, 1);
  await M.readUpTo(db, runner, 1e9);
  await M.readUpTo(db, runner, 0);
  assert.equal((await M.unread(db, "v")).mine, 0, "never goes back");
  await say(coach, "4");
  assert.equal((await M.unread(db, "v")).mine, 1, "reading ahead of what exists doesn't hide what comes");
});

test("when coaching ends the coach is out at once and the runner can only read", async () => {
  await say(coach, "Srećno");
  const run = await ran("v", "2026-12-20");
  await P.endCoaching(db, { athleteId: "v" });
  assert.equal(await M.conversation(db, coach), null);
  assert.equal(await say(coach, "Još nešto"), null);
  assert.equal(await say(runner, "Hvala"), null);
  assert.equal(await M.react(db, "z", run, "👍", true), false);
  const c = await M.conversation(db, runner);
  assert.deepEqual([texts(c), c.open], [["coach: Srećno"], false]);
  await join("y", "v");
  assert.deepEqual((await M.conversation(db, runner)).messages, [], "a new coach starts a new conversation");
  assert.deepEqual((await M.conversation(db, { coachId: "y", athleteId: "v" })).messages, []);
});

test("older messages come a page at a time", async () => {
  for (let i = 1; i <= 60; i++) await say(runner, `${i}`);
  const last = await M.conversation(db, coach);
  assert.deepEqual([last.messages.length, last.messages[0].text, last.more], [50, "11", true]);
  const older = await M.conversation(db, coach, last.messages[0].seq);
  assert.deepEqual([older.messages.length, older.messages.at(-1).text, older.more], [10, "10", false]);
});

test("a comment on a run is in the conversation and on the run", async () => {
  const run = await ran("v", "2026-12-20"), old = await ran("v", "2026-12-01"), other = await ran("m", "2026-12-20");
  const sent = await say(coach, "Bravo", run);
  assert.equal(sent.message.run, "Dužina");
  assert.equal(await say(coach, "Pre mene", old), null);
  assert.equal(await say(coach, "Tuđe", other), null);
  assert.equal(await say(runner, "Tuđe", other), null);
  await say(runner, "Hvala", run);
  const talk = await M.runTalk(db, coach, [run]);
  assert.deepEqual(talk[run].comments.map((c) => `${c.name}: ${c.text}`), ["Željko: Bravo", "V: Hvala"]);
  await db.query("delete from coaching_runs where id = $1", [run]);
  const kept = (await M.conversation(db, runner)).messages;
  assert.deepEqual(kept.map((m) => [m.text, m.run]), [["Bravo", undefined], ["Hvala", undefined]]);
});

test("reactions: one of each per person, only on runs they see", async () => {
  const run = await ran("v", "2026-12-20"), old = await ran("v", "2026-12-01");
  assert.equal(await M.react(db, "z", run, "🔥", true), true);
  await M.react(db, "z", run, "🔥", true);
  await M.react(db, "v", run, "🔥", true);
  await M.react(db, "v", run, "💪", true);
  assert.equal(await M.react(db, "y", run, "🔥", true), false);
  assert.equal(await M.react(db, "z", old, "🔥", true), false);
  assert.equal(await M.react(db, "z", run, "🙈", true), false);
  assert.deepEqual((await M.runTalk(db, coach, [run]))[run], { comments: [], counts: { "🔥": 2, "💪": 1 }, mine: ["🔥"] });
  await M.react(db, "z", run, "🔥", false);
  assert.deepEqual((await M.runTalk(db, runner, [run]))[run].counts, { "🔥": 1, "💪": 1 });
});

test("one email until it is read, none while it is open or turned off", async () => {
  const claim = () => M.claimMail(db, "z", "v", "runner");
  const away = () => db.query("update coaching_reads set seen_at = now() - interval '3 minutes'");
  assert.deepEqual([await claim(), await claim()], [true, false]);
  await M.releaseMail(db, "z", "v", "runner");
  assert.equal(await claim(), true, "a failed email can be tried again");
  await M.readUpTo(db, runner, 0);
  assert.equal(await claim(), false, "open just now");
  await away();
  await M.setMail(db, "v", false);
  assert.deepEqual([await claim(), await M.wantsMail(db, "v")], [false, false]);
  await M.setMail(db, "v", true);
  assert.equal(await claim(), true);
  assert.equal(await M.claimMail(db, "z", "v", "coach"), true, "each side has its own");
});

test("a demo runner can't be written to", async () => {
  const demo = await P.addDemo(db, "z");
  assert.equal(await say({ coachId: "z", athleteId: demo }, "Halo"), null);
  assert.equal(await M.conversation(db, { coachId: "z", athleteId: demo }), null);
});

test("download has the messages and reactions, and delete removes them", async () => {
  const run = await ran("v", "2026-12-20");
  await say(coach, "Bravo", run);
  await say({ athleteId: "m" }, "Ostaje");
  await M.react(db, "z", run, "👏", true);
  await M.setMail(db, "v", false);
  await M.readUpTo(db, runner, 1e9);
  const file = await N.exportAthlete(db, "v");
  assert.deepEqual([file.messages[0].from, file.messages[0].text, file.messages[0].about], ["Željko", "Bravo", "Dužina"]);
  assert.deepEqual([file.reactions[0].from, file.reactions[0].reaction], ["Željko", "👏"]);
  await N.deleteAthlete(db, "v");
  for (const t of ["coaching_reads", "coaching_reactions", "coaching_mail_off", "coaching_runs"])
    assert.equal((await db.query(`select 1 from ${t}`)).rows.length, 0, t);
  assert.deepEqual((await db.query("select text from coaching_messages")).rows, [{ text: "Ostaje" }]);
});
