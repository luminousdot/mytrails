# Coaching step 2: invites, consent and the calendar

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Željko invites a runner, the runner joins and agrees to share their data, Željko plans their weeks from his library (workouts, rest, notes and races) and publishes them, and the runner sees the plan. A demo runner lets him try it before anyone joins.

**Architecture:** Same shape as step 1. Pure rules in `src/lib/coaching/`, SQL in files that take a `db`, thin routes under `/api/coaching`, Once UI screens on top. Permission is part of every SQL statement, not a check before it, so access ends the moment coaching ends.

**Tech Stack:** Next.js 16.4.6 (App Router), React 19, TypeScript, Once UI 3.3.1 (`Sidebar`, `Calendar` from `@once-ui-system/core/calendar`), Postgres through `pg`, Better Auth, `node --test` with PGlite. No new packages.

**Spec:** [2026-12-17-coaching-design.md](../specs/2026-12-17-coaching-design.md)

**Look:** the throwaway mockup at `/sr/coach/mock` (`src/app/[lang]/coach/mock/`, not in git). Copy its layout and Once UI choices, not its data handling. Task 10 moves it to a local branch.

## Global Constraints

- Once UI components only. No component borders, no Tailwind, never JetBrains Mono. Read `node_modules/@once-ui-system/core/AGENTS.md` first.
- **Reuse Once UI before inventing anything** (Vlada, 18 Dec). For each screen, look first for a Once UI block or layout (Dashboard blocks, `Sidebar`, `Calendar`, `Dialog`, charts, `Feedback`, lists) and adapt it. Write a new component only when nothing in Once UI comes close, and say which one was missing in the task's commit message.
- Every string in `src/i18n/en.ts` and `src/i18n/sr.ts`, Serbian in Latin script. Links through `localePath(lang, …)`.
- **Names stay in the nominative in Serbian copy**, because we can't decline a stored name: "Šta Željko vidi", "Tvoj trener: Željko", never "sa {name}om". Avoid gendered verbs about the reader.
- Red, orange and blue only in training graphs.
- Off unless `COACHING_ENABLED=1` and `DATABASE_URL` is set. Pages are `noindex`, and nothing public links to them.
- A day is a `YYYY-MM-DD` string everywhere. Read it from Postgres as `day::text`; `pg` turns a bare `date` into a local-time `Date` and can shift it by a day.
- "Today" is today in `Europe/Belgrade`, worked out on the server and passed down. (call)
- Files tested by `node --test` may only use `import type` for relative imports: Node can't resolve our extensionless paths. A helper two of them need is passed in or kept in one file.
- Health data (injuries) never goes to a log, an email, an error message or a language model. This step records the separate assistant consent but sends nothing to a model.
- Check every screen in light and dark, at 375 px and desktop, in `/sr` and `/en`, and with the keyboard only.
- Local commits only. Pushing, opening a pull request, migrating a hosted database and changing Vercel settings each need Vlada's OK.
- Stage files by name. Never `git add .`: the mockup and `.env.local` must stay out.

## Review Focus

1. An invite link opened by two people, twice by the same person, after 7 days, or by Željko himself to see how it looks: one person joins, a repeat is harmless, and looking never uses it up. (Tasks 2, 6)
2. Coaching ends while the calendar is open in another tab: the next load or save gets "not found" and shows nothing about the runner. (Tasks 2, 3, 4)
3. A draft or a private note never reaches the runner: not on screen, not in the page's data, not in the download, not after publishing the week. (Tasks 3, 9)
4. A workout changed in one tab while the week is published from another: the changed one isn't published unseen. (Tasks 3, 7)
5. Just after midnight in Serbia, and in the weeks when the clocks change: workouts stay on their day and Monday stays Monday. (Task 1)

## Files

| File | Responsibility |
|---|---|
| `src/lib/coaching/days.ts` | Day arithmetic, weeks, what a day shows, notes and races. Pure. |
| `src/lib/coaching/person.ts` | Profile and consent. Pure. |
| `src/lib/coaching/people.ts` | SQL: invites, links, profiles, races, the demo runner |
| `src/lib/coaching/plan.ts` | SQL: planned workouts, rests and notes, download, delete |
| `src/lib/coaching/access.ts` | Who is asking (extended) |
| `db/coaching/003_people.sql`, `004_plan.sql` | Tables |
| `src/app/api/coaching/{invites,athletes,me}/**` | Routes |
| `src/app/[lang]/coach/{athletes/[id],invite/[token],training,settings}/**` | Pages |
| `src/components/coaching/**` | Screens |

---

### Task 1: Days, weeks and what a day shows

**Files:**
- Create: `src/lib/coaching/days.ts`
- Test: `tests/coaching-days.test.mjs`

**Interfaces:**
- Consumes: `Workout`, `Item` (types)
- Produces:

```ts
export type Note = { title: string; text: string; private: boolean };
export type Planned = {
  id: string; day: string; kind: "workout" | "rest" | "note"; status: "draft" | "published";
  version: number; workout: Workout | null; libraryId: string | null; note: Note | null;
};
export type RaceInput = { raceId: string | null; name: string; day: string; km: number; climb: number | null; note: string };
export type Race = RaceInput & { id: string; main: boolean };
export type DayView = { day: string; kind: "workouts" | "rest" | "none"; workouts: Planned[]; rest: Planned | null; notes: Planned[]; races: Race[] };
export function isDay(x: unknown): x is string;                  // a real calendar date, 2020 to 2100
export function addDays(day: string, n: number): string;
export function mondayOf(day: string): string;
export function weekOf(day: string): string[];                   // seven days, Monday first
export function monthGrid(day: string): { from: string; to: string }; // whole weeks that cover the month
export function todayIn(now: Date, timeZone?: string): string;   // default Europe/Belgrade
export function dayViews(days: string[], entries: Planned[], races?: Race[]): DayView[];
/** What a week holds. Screens pass `items` to `totals` from workout.ts. */
export function weekLoad(entries: Planned[]): { items: Item[]; drafts: Planned[] };
export function cleanRace(x: unknown): RaceInput | null;         // name 1-120, real day, km above 0 to 400, climb 0-30,000 or null, note up to 500
export function cleanNote(x: unknown): Note | null;              // title 1-120, text up to 2,000, private a boolean
export function mainRace(races: Race[]): Race | null;
```

A rest on a day that also has a workout is ignored, not deleted. So a draft placed on a published rest day changes nothing for the runner until it's published. `weekLoad.drafts` holds draft workouts, rests and shared notes. A private note is never a draft: it is never published. Notes and races don't change what kind a day is. A runner can have any number of races; at most one is the main one.

- [ ] **Step 1: Write the failing tests**

```js
test("days don't slip around midnight or when the clocks change", () => {
  assert.equal(D.todayIn(new Date("2026-12-17T23:30:00Z")), "2026-12-18");
  assert.equal(D.todayIn(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
  assert.equal(D.addDays("2027-03-27", 2), "2027-03-29");
  assert.equal(D.addDays("2026-10-24", 2), "2026-10-26");
  assert.equal(D.mondayOf("2027-03-28"), "2027-03-22");
  assert.deepEqual(D.weekOf("2026-12-17").at(0), "2026-12-14");
  assert.equal(D.weekOf("2026-12-31").at(-1), "2027-01-03");
  assert.deepEqual(D.monthGrid("2026-12-17"), { from: "2026-11-30", to: "2027-01-03" });
});

test("only real dates count as days", () => {
  for (const x of ["2026-02-30", "2026-2-3", "17.12.2026", "", null, 5]) assert.equal(D.isDay(x), false, String(x));
  assert.equal(D.isDay("2028-02-29"), true);
});

const run = (id, day, status, seconds = 2700) => ({ id, day, status, kind: "workout", version: 1, libraryId: null,
  note: null, workout: { name: "Lagano", notes: "", tags: [], items: [{ type: "step", kind: "run", length: { by: "time", seconds }, terrain: "any" }] } });
const rest = (id, day, status) => ({ id, day, status, kind: "rest", version: 1, libraryId: null, workout: null, note: null });
const note = (id, day, status, priv = false) => ({ id, day, status, kind: "note", version: 1, libraryId: null, workout: null,
  note: { title: "Podigni broj", text: "", private: priv } });

test("workout, rest and not planned are three different things", () => {
  const views = D.dayViews(["2026-12-14", "2026-12-15", "2026-12-16"],
    [rest("r1", "2026-12-14", "published"), rest("r2", "2026-12-15", "published"), run("w", "2026-12-15", "draft")]);
  assert.deepEqual(views.map((v) => v.kind), ["rest", "workouts", "none"]);
});

test("a week adds up, and counts its drafts", () => {
  const load = D.weekLoad([run("a", "2026-12-15", "published"), run("b", "2026-12-17", "draft", 600), rest("r", "2026-12-18", "draft")]);
  assert.equal(W.totals(load.items).seconds, 3300);
  assert.deepEqual(load.drafts.map((x) => x.id), ["b", "r"]);
});

test("notes and races sit beside the day, and private notes are never drafts", () => {
  const race = { id: "x", raceId: null, name: "Jablanik Trail", day: "2026-12-16", km: 17.5, climb: 900, note: "", main: true };
  const [a, b] = D.dayViews(["2026-12-15", "2026-12-16"], [note("n", "2026-12-15", "draft"), rest("r", "2026-12-16", "published")], [race]);
  assert.deepEqual([a.kind, a.notes.length, b.kind, b.races[0].name], ["none", 1, "rest", "Jablanik Trail"]);
  assert.deepEqual(D.weekLoad([note("s", "2026-12-15", "draft"), note("p", "2026-12-15", "draft", true)]).drafts.map((x) => x.id), ["s"]);
  assert.equal(D.mainRace([{ ...race, main: false }]), null);
});

test("a race needs a name, a real day and a sensible distance", () => {
  const race = { raceId: null, name: " Jablanik Trail ", day: "2027-04-25", km: 17.5, climb: null, note: "Start 9:00" };
  assert.deepEqual(D.cleanRace(race), { ...race, name: "Jablanik Trail" });
  for (const wrong of [{ name: "" }, { day: "2027-02-30" }, { km: 0 }, { km: 401 }, { climb: -1 }, { note: "x".repeat(501) }])
    assert.equal(D.cleanRace({ ...race, ...wrong }), null);
});

test("a note needs a title", () => {
  assert.deepEqual(D.cleanNote({ title: " Trka sutra ", text: "", private: false }), { title: "Trka sutra", text: "", private: false });
  for (const wrong of [{ title: "" }, { title: "x".repeat(121) }, { text: "x".repeat(2001) }, { private: "da" }])
    assert.equal(D.cleanNote({ title: "Trka", text: "", private: false, ...wrong }), null);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: the new file fails, the 86 existing tests pass.
- [ ] **Step 3:** Implement `days.ts`. Do all arithmetic in UTC on the string; only `todayIn` knows a time zone.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `days.ts` and its test: `Coaching: days and weeks`

### Task 2: Invites, links, profiles, races and the demo runner

**Files:**
- Create: `db/coaching/003_people.sql`, `src/lib/coaching/person.ts`, `src/lib/coaching/people.ts`
- Modify: `scripts/coaching-coach.mjs`
- Test: `tests/coaching-people.test.mjs`

**Interfaces:**
- Consumes: `Db`, `RaceInput`, `Race` (types)
- Produces, in `person.ts`:

```ts
export const CONSENT_VERSION = "2026-12-18";
export const HOURS = ["0-4", "4-6", "6-8", "8+"] as const;
export type Profile = { name: string; hours: (typeof HOURS)[number] | null; days: number[] /* 0 = Monday */; injuries: string };
export function cleanProfile(x: unknown): Profile | null;
```

and in `people.ts`:

```ts
export function newToken(): { token: string; hash: string };       // 32 random bytes, base64url; hash is SHA-256 in hex
export function hashToken(token: string): string;
export function createInvite(db: Db, coachId: string, hash: string): Promise<{ id: string; expiresAt: string }>;
export function cancelInvite(db: Db, coachId: string, id: string): Promise<boolean>;   // unused ones only
export type InviteView = { kind: "open"; coachName: string } | { kind: "own" } | { kind: "mine" } | { kind: "gone" };
export function viewInvite(db: Db, hash: string, userId: string | null): Promise<InviteView>;
export function acceptInvite(db: Db, a: { hash: string; athleteId: string; consent: string; profile: Profile; race: RaceInput | null; ai: boolean }):
  Promise<"joined" | "gone" | "own" | "has-coach">;
export type Athlete = { id: string; profile: Profile; race: Race | null /* the main one */; since: string; demo: boolean; ai: boolean };
export function listAthletes(db: Db, coachId: string): Promise<Athlete[]>;             // by name, Serbian order
export function getAthlete(db: Db, coachId: string, athleteId: string): Promise<Athlete | null>;
export type Me = { profile: Profile; races: Race[]; coach: { name: string; since: string; consentedAt: string; aiConsentedAt: string | null } | null };
export function getMe(db: Db, athleteId: string): Promise<Me | null>;                  // null = never joined
export function saveProfile(db: Db, athleteId: string, p: Profile): Promise<boolean>;  // only an existing one
type Who = { athleteId: string; coachId?: string };   // with coachId: the coach acting, which needs an active link
export function listRaces(db: Db, who: Who): Promise<Race[] | null>;
export function saveRace(db: Db, who: Who, r: RaceInput & { id?: string; main: boolean }): Promise<Race | null>; // main unsets the others
export function removeRace(db: Db, who: Who, id: string): Promise<boolean>;
export function setAiConsent(db: Db, athleteId: string, on: boolean): Promise<boolean>;
export function addDemo(db: Db, coachId: string): Promise<string>;  // the demo runner's id
export function endCoaching(db: Db, by: { coachId: string; athleteId: string } | { athleteId: string }): Promise<boolean>;
```

Tables:

- `coaching_coaches`: add `name text not null default ''`.
- `coaching_invites`: `id uuid`, `coach_id`, `token_hash text unique`, `created_at`, `expires_at` (7 days), `used_at`, `used_by`.
- `coaching_links`: `id uuid`, `coach_id`, `athlete_id`, `invite_id uuid unique` (null for a demo), `started_at`, `consent_version`, `consented_at`, `adult_confirmed_at`, `ai_consented_at`, `demo boolean default false`, `ended_at`, `ended_by` (`coach` or `athlete`); check `coach_id <> athlete_id`; **unique index on `athlete_id` where `ended_at is null`**, which is what makes "one active coach" true even for two requests at once.
- `coaching_profiles`: `athlete_id` primary key, `name`, `hours`, `days int[]`, `injuries`, `updated_at`.
- `coaching_races`: `id uuid`, `athlete_id`, `race_id`, `name`, `day date`, `km numeric`, `climb int`, `note`, `main boolean`, `created_by`, `updated_at`; unique index on `athlete_id` where `main`. Races aren't drafts: both sides see a change at once.

Rules:

- `cleanProfile`: name 1–80 characters, days unique and 0–6, injuries up to 1,000.
- `acceptInvite` is one SQL statement: mark the invite used, then insert the link, the profile and the race from that row. If the runner already has a coach the unique index rejects the whole statement, so the invite stays unused. Turn Postgres error `23505` into `"has-coach"`. An invite this runner already used, with the link still active, answers `"joined"`.
- An invite from a coach whose status isn't `active` is `gone`.
- A race given on joining becomes the main one, and an earlier main one stops being main. `null` leaves races alone.
- `ai` on joining sets `ai_consented_at`. `setAiConsent` needs an active link; turning it off clears the time.
- `addDemo` makes a runner nobody can sign in as (id `demo:<uuid>`), named "Demo", linked to that coach with `demo` true, with a hand-typed main race 16 weeks away and nothing planned. Ending coaching with a demo deletes all of its data.

- [ ] **Step 1: Write the failing tests** (setup as in `coaching-library.test.mjs`; coaches `"z"` and `"y"` active, named "Željko" and "Jovana"; runners `"v"` and `"m"`)

```js
const join = (hash, athleteId, extra = {}) => P.acceptInvite(db, { hash, athleteId, consent: "2026-12-18",
  profile: { name: "Vlada", hours: "4-6", days: [1, 3, 5], injuries: "" }, race: null, ai: false, ...extra });
const race = { raceId: "itra-1", name: "Jablanik Trail", day: "2027-04-25", km: 17.5, climb: 900, note: "Cilj ispod 2:30" };
const invite = async (coach = "z") => { const t = P.newToken(); return { ...t, ...(await P.createInvite(db, coach, t.hash)) }; };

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
```

Add a test for `cleanProfile` with the limits above, including a day list that repeats or is out of order.

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3:** Write the SQL, `person.ts` and `people.ts`. Every coach query joins `coaching_links` with `ended_at is null`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** `coaching-coach.mjs add <email> "<name>"` now requires the name runners will see, and `coaching-coach.mjs demo <email>` gives that coach a demo runner. Run `npm run coaching:migrate` locally without `--yes`, then with it. Expected: `003_people.sql` listed, then run.
- [ ] **Step 6:** Commit: `Coaching: invites, links, profiles and races`

### Task 3: The plan

**Files:**
- Create: `db/coaching/004_plan.sql`, `src/lib/coaching/plan.ts`
- Test: `tests/coaching-plan.test.mjs`

**Interfaces:**
- Consumes: `Planned`, `Note`, `Workout`, `Db` (types); Task 2's tables
- Produces:

```ts
type Pair = { coachId: string; athleteId: string };
export function listPlan(db: Db, who: Pair, from: string, to: string): Promise<Planned[] | null>;  // null = not their runner
export function listTraining(db: Db, athleteId: string, from: string, to: string): Promise<Planned[]>; // published only
export function placeWorkout(db: Db, who: Pair, a: { workoutId: string; day: string; requestId: string }): Promise<Planned | null>;
export function placeRest(db: Db, who: Pair, a: { day: string; requestId: string }): Promise<Planned | null>;
export function placeNote(db: Db, who: Pair, a: { day: string; note: Note; requestId: string }): Promise<Planned | null>;
export function updateNote(db: Db, who: Pair, id: string, note: Note, version: number): Promise<Planned | "stale" | null>;
export function updatePlanned(db: Db, who: Pair, id: string, w: Workout, version: number): Promise<Planned | "stale" | null>;
export function movePlanned(db: Db, who: Pair, id: string, day: string, version: number): Promise<Planned | "stale" | null>;
export function setRemoved(db: Db, who: Pair, id: string, removed: boolean, version?: number): Promise<boolean | "stale">;
/** Publishes only the versions the coach was looking at. Returns the ones it published. */
export function publish(db: Db, who: Pair, items: { id: string; version: number }[]): Promise<Planned[] | null>;
export function exportAthlete(db: Db, athleteId: string): Promise<object | null>;
export function deleteAthlete(db: Db, athleteId: string): Promise<boolean>;
```

Table `coaching_planned`: `id uuid`, `request_id uuid`, `coach_id`, `athlete_id`, `day date`, `kind`, `status` default `draft`, `library_id uuid`, `name`, `notes`, `tags text[]`, `items jsonb`, `version`, `private boolean default false`, `published_at`, `created_at`, `updated_at`, `deleted_at`. A note keeps its title in `name` and its text in `notes`. Unique `(coach_id, request_id)`; unique `(coach_id, athlete_id, day)` where `kind = 'rest' and deleted_at is null`; index `(athlete_id, day)`; a check that a workout has `items` and a rest or note doesn't, and that only a note can be private. Totals are worked out from the steps, not stored.

Rules:

- `placeWorkout` copies from the library inside the database, sets the library's `last_used_at`, and needs an active link and a workout that isn't deleted. The same `requestId` returns the one already placed.
- `placeRest` on a day that already has a rest returns that rest.
- Restoring a rest when the day got a new one meanwhile returns `false`, not a database error.
- Changing or moving a published workout or note keeps it published, so the runner sees it at once.
- A private note is never published: `publish` skips it, and `listTraining` and `exportAthlete` never return it. Making a published note private takes it back from the runner.
- `exportAthlete` holds profile, races, coaching periods with consent dates (the assistant one too), and published workouts and shared notes. Never drafts or private notes.
- `deleteAthlete` removes the runner's planned items, races, profile and links, and blanks `used_by` on their invites, in one statement. The mytrail.run account stays.

- [ ] **Step 1: Write the failing tests** (runner `"v"` joined to `"z"`; a library workout `lib` of `"z"`)

```js
const who = { coachId: "z", athleteId: "v" };
const place = (day, requestId = crypto.randomUUID()) => N.placeWorkout(db, who, { workoutId: lib.id, day, requestId });
const week = ["2026-12-14", "2026-12-20"];

test("placing copies: later library changes don't touch the plan", async () => {
  const p = await place("2026-12-15");
  await L.updateWorkout(db, "z", lib.id, { ...w, name: "Novo ime" }, 1);
  const [saved] = await N.listPlan(db, who, ...week);
  assert.deepEqual([saved.workout.name, saved.day, saved.status], [w.name, "2026-12-15", "draft"]);
  await N.updatePlanned(db, who, p.id, { ...w, name: "Samo za Vladu" }, 1);
  assert.equal((await L.getWorkout(db, "z", lib.id)).name, "Novo ime");
  assert.notEqual((await L.getWorkout(db, "z", lib.id)).lastUsedAt, null);
});

test("a double tap places one workout", async () => {
  const r = crypto.randomUUID();
  assert.equal((await place("2026-12-15", r)).id, (await place("2026-12-15", r)).id);
  assert.equal((await N.listPlan(db, who, ...week)).length, 1);
});

test("the runner never gets a draft, in the plan or the download", async () => {
  const p = await place("2026-12-15");
  await N.placeRest(db, who, { day: "2026-12-16", requestId: crypto.randomUUID() });
  assert.deepEqual(await N.listTraining(db, "v", ...week), []);
  assert.equal(JSON.stringify(await N.exportAthlete(db, "v")).includes(w.name), false);
  await N.publish(db, who, [{ id: p.id, version: 1 }]);
  assert.deepEqual((await N.listTraining(db, "v", ...week)).map((x) => x.id), [p.id]);
  assert.equal(JSON.stringify(await N.exportAthlete(db, "v")).includes(w.name), true);
});

test("a private note never reaches the runner, even when the week is published", async () => {
  const add = (title, priv) => N.placeNote(db, who, { day: "2026-12-15", note: { title, text: "", private: priv }, requestId: crypto.randomUUID() });
  const [p, s] = [await add("Pitaj za koleno", true), await add("Broj podigni do 10h", false)];
  assert.deepEqual((await N.publish(db, who, [{ id: p.id, version: 1 }, { id: s.id, version: 1 }])).map((x) => x.id), [s.id]);
  const seen = JSON.stringify([await N.listTraining(db, "v", ...week), await N.exportAthlete(db, "v")]);
  assert.equal(seen.includes("koleno"), false);
  assert.equal(seen.includes("Broj"), true);
  await N.updateNote(db, who, s.id, { title: "Broj podigni do 10h", text: "", private: true }, 1);
  assert.deepEqual(await N.listTraining(db, "v", ...week), []);
});

test("publishing skips what changed since the coach looked", async () => {
  const [a, b] = [await place("2026-12-15"), await place("2026-12-16")];
  await N.updatePlanned(db, who, b.id, { ...w, name: "Iz drugog prozora" }, 1);
  const done = await N.publish(db, who, [{ id: a.id, version: 1 }, { id: b.id, version: 1 }]);
  assert.deepEqual(done.map((x) => x.id), [a.id]);
});

test("an older version can't overwrite, move or remove a newer one", async () => {
  const p = await place("2026-12-15");
  assert.equal((await N.movePlanned(db, who, p.id, "2026-12-18", 1)).version, 2);
  assert.equal(await N.updatePlanned(db, who, p.id, w, 1), "stale");
  assert.equal(await N.movePlanned(db, who, p.id, "2026-12-19", 1), "stale");
  assert.equal(await N.setRemoved(db, who, p.id, true, 1), "stale");
  assert.equal((await N.listPlan(db, who, ...week))[0].day, "2026-12-18");
});

test("remove and undo", async () => {
  const p = await place("2026-12-15");
  assert.equal(await N.setRemoved(db, who, p.id, true, 1), true);
  assert.deepEqual(await N.listPlan(db, who, ...week), []);
  assert.equal(await N.setRemoved(db, who, p.id, false), true);
  assert.equal((await N.listPlan(db, who, ...week)).length, 1);
});

test("nothing works for another coach, or once coaching ends", async () => {
  const p = await place("2026-12-15");
  const tries = async (pair) => [
    await N.listPlan(db, pair, ...week), await N.updatePlanned(db, pair, p.id, w, 1), await N.movePlanned(db, pair, p.id, "2026-12-18", 1),
    await N.setRemoved(db, pair, p.id, true, 1), await N.publish(db, pair, [{ id: p.id, version: 1 }]),
    await N.placeRest(db, pair, { day: "2026-12-17", requestId: crypto.randomUUID() }),
    await N.placeWorkout(db, pair, { workoutId: lib.id, day: "2026-12-17", requestId: crypto.randomUUID() }),
    await N.placeNote(db, pair, { day: "2026-12-17", note: { title: "x", text: "", private: false }, requestId: crypto.randomUUID() })];
  const nothing = [null, null, null, false, null, null, null, null];
  assert.deepEqual(await tries({ coachId: "y", athleteId: "v" }), nothing);
  await P.endCoaching(db, who);
  assert.deepEqual(await tries(who), nothing);
});

test("delete removes everything about the runner and nobody else", async () => {
  await place("2026-12-15");
  assert.equal(await N.deleteAthlete(db, "v"), true);
  for (const t of ["planned", "links", "profiles", "races"])
    assert.equal((await db.query(`select 1 from coaching_${t} where athlete_id = 'v'`)).rows.length, 0, t);
  assert.equal((await L.listWorkouts(db, "z")).length, 1);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3:** Write the SQL and `plan.ts`. Follow `library.ts` for versions and repeated saves.
- [ ] **Step 4:** Run `npm test`. Expected: all pass. Run the local migration.
- [ ] **Step 5:** Commit: `Coaching: the plan`

### Task 4: Access and routes

**Files:**
- Modify: `src/lib/coaching/access.ts`, `src/components/coaching/api.ts`, `src/app/[lang]/coach/library/page.tsx` (reads the old `Access` kinds)
- Create: routes below

**Interfaces:**
- Produces:

```ts
export type Access = { kind: "off" } | { kind: "signed-out" }
  | { kind: "in"; userId: string; email: string; db: Db; coach: boolean; athlete: boolean };  // athlete = has a profile
export function coachOr(): …;      // unchanged
export function athleteOr(): Promise<{ athlete: { userId: string; db: Db } } | { response: Response }>;
export function signedInOr(): Promise<{ user: { userId: string; email: string; db: Db } } | { response: Response }>;
export const realEmail: (email: string) => boolean;   // false for Strava's "@users.mytrails.invalid"
```

One person can be both a coach and a runner, so these are two flags, not one kind.

| Route | Body | Answers |
|---|---|---|
| `POST /api/coaching/invites` | | `{ id, token, expiresAt }` |
| `DELETE /api/coaching/invites/[id]` | | 200, 404 |
| `POST /api/coaching/invites/accept` | `{ token, adult, health, ai, consent, profile, race }` | 200; 400; 403 `"no email"` for a Strava address; 409 `"has coach"`, `"own"` or `"consent changed"`; 410 gone |
| `GET /api/coaching/athletes/[id]/plan?from&to` | | `{ plan }`, 400 over 100 days, 404 |
| `POST /api/coaching/athletes/[id]/plan` | `{ day, requestId }` with `workoutId`, `rest: true` or `note` | `{ planned }`, 400, 404 |
| `PUT /api/coaching/athletes/[id]/plan/[planned]` | `{ workout, version }` or `{ note, version }` | `{ planned }`, 400, 404, 409 with the current one |
| `PATCH /api/coaching/athletes/[id]/plan/[planned]` | `{ day, version }`, `{ removed: true, version }` or `{ removed: false }` | as `PUT` |
| `POST /api/coaching/athletes/[id]/publish` | `{ items }`, up to 100 | `{ published }`, 400, 404 |
| `GET`, `POST /api/coaching/athletes/[id]/races`, the same under `/me/races` | `{ race }` with `main` | `{ races }` or `{ race }`, 400, 404 |
| `PUT`, `DELETE /api/coaching/athletes/[id]/races/[race]`, the same under `/me/races/[race]` | `{ race }` | as above |
| `PUT /api/coaching/me/ai` | `{ on }` | 200, 400, 404 |
| `DELETE /api/coaching/athletes/[id]` | | ends coaching: 200, 404 |
| `PUT /api/coaching/me/profile` | `{ profile }` | 200, 400 |
| `POST /api/coaching/me/end` | | 200, 404 |
| `GET /api/coaching/me/export` | | a JSON file, `cache-control: no-store` |
| `DELETE /api/coaching/me` | | 200 |

The token goes in the request body, so it stays out of API logs. `adult` and `health` must both be `true`, `ai` is a boolean and may be `false`, and `consent` must equal `CONSENT_VERSION`.

- [ ] **Step 1:** Implement access, the routes and the calls in `api.ts`.
- [ ] **Step 2:** With two local accounts (`coach@example.test` and a new `runner@example.test`, codes from the server log), check from the browser: create an invite, accept it, place a workout, a rest and both kinds of note, add two races and switch the main one, list, publish, move, remove, undo.
- [ ] **Step 3:** Check the refusals: signed out 401; runner calling coach routes 403; another runner's id 404; a malformed id, day or `requestId` 400; `health: false` 400; after ending the coaching, every `/athletes/[id]` route 404.
- [ ] **Step 4:** Run `npm run lint && npm test && npx tsc --noEmit`. Expected: no errors. The library still opens for the coach.
- [ ] **Step 5:** Commit: `Coaching: people and plan routes`

### Task 5: Side menu and training colours

**Files:**
- Rewrite: `src/components/coaching/CoachShell.tsx`
- Create: `src/components/coaching/AthleteShell.tsx`, `src/app/[lang]/coach/(coach)/layout.tsx` (moves `library` into the group; its address doesn't change)
- Modify: `src/app/[lang]/coach/page.tsx`, `CLAUDE.md`, both language files
- Commit from the working folder: `src/components/coaching/WorkoutBars.tsx`, `src/components/coaching/effort.css`

**Interfaces:**
- Produces: `CoachShell({ athletes, isAthlete, children }: { athletes: { id: string; name: string }[]; isAthlete: boolean; children: ReactNode })`, `AthleteShell({ isCoach, children })`

Behaviour:

- Coach: Once UI `Sidebar`, as in the mockup. Library, then athletes by name with "+" for an invite. The demo runner carries a "Demo" tag. It folds, remembers its width, and is a drawer on phones that closes after a choice. "Danas", search and attention dots wait for step 5, since nothing feeds them yet. (call)
- Runner: a top menu with Plan and Settings. Someone who is both gets a link to the other side.
- `/coach` sends a coach to the library, a runner to `/coach/training`, anyone else to the page explaining the pilot, and a signed-out visitor to sign-in and back.
- The shell must not wait for the athlete list: show the menu at once and the names inside `Suspense`.

- [ ] **Step 1:** Build both shells and move the library into the new one.
- [ ] **Step 2:** In `CLAUDE.md`, add to the brand rule: "Exception (Vlada, 17 Dec 2026): training graphs under `/coach` use the effort colours in `src/components/coaching/effort.css`."
- [ ] **Step 3:** Check the library still does everything from step 1: type, edit, undo, search. Check its bars in the new colours in light and dark. This hasn't been looked at yet.
- [ ] **Step 4:** Run the checks in Global Constraints, then `npm run lint && npm test && npm run build` (stop the dev server first).
- [ ] **Step 5:** Commit: `Coaching: side menu and training colours`

### Task 6: Inviting and joining

**Files:**
- Create: `src/components/coaching/InviteDialog.tsx`, `src/components/coaching/Join.tsx`, `src/components/coaching/ProfileFields.tsx`, `src/components/coaching/RacePicker.tsx`, `src/app/[lang]/coach/invite/[token]/page.tsx`
- Modify: `CoachShell.tsx`, both language files

**Interfaces:**
- Consumes: `viewInvite`, the invite routes, `useRaceIndex`
- Produces: `ProfileFields({ value, onChange, errors })`, `RacePicker({ value, onChange }: { value: RaceInput | null; onChange: (r: RaceInput | null) => void })`. Tasks 8 and 9 reuse both.

Behaviour:

- "+" opens the dialog. A button makes the link; the dialog shows it once, with Copy and "Cancel this link". It says the link works for one person for 7 days and can't be shown again.
- The invite page names the coach and lists what the coach will see, also before sign-in. Sign-in goes through `/login?next=` and comes back. The page sends no referrer, so the link doesn't leak to other sites.
- Three steps, not the mockup's four: sign in, what the coach sees and consent, a few questions. Connecting a watch joins the flow in step 4, when there is something to connect.
- The coach can see: the plan, the answers given here including injuries, and later runs, effort, pain and messages. Two required unticked boxes: 18 or over, and sharing health data with this coach. Each shows its own error. Then a third, optional and unticked, set apart: "{coach} may use an AI assistant (Anthropic's Claude) to review my training, including my feedback and notes. My name isn't sent." Coaching works the same without it, and it can be changed in Privacy. Its wording is a draft for Vlada to check, with the privacy policy.
- Only the name is required. The race, which becomes the main one, is picked from mytrail.run (with a distance when it has several), typed by hand, or left as "not sure yet".
- Nothing is saved until the last button, which sends everything once. A dropped connection keeps the answers, and sending again is safe.
- Signed in with Strava: explain that coaching needs a real email address, with a button to sign in with an email code.
- Gone, own invite and already has a coach each get their own short message and a way on. A link this runner already used opens their plan.

- [ ] **Step 1:** Add the strings and build the dialog, page and fields.
- [ ] **Step 2:** In the browser: coach makes a link, the runner opens it signed out, signs in with a code, joins, and lands on `/coach/training` (a plain page until Task 9). The runner's name appears in the coach's menu after a reload.
- [ ] **Step 3:** Check: no box ticked, one box ticked, the assistant box ticked and not (read `ai_consented_at` in the local database), the network cut on the last button and then retried, the same link opened again, the coach opening it, a cancelled link, an expired one (change `expires_at` in the local database).
- [ ] **Step 4:** Run the checks in Global Constraints and `npm run lint && npm test`.
- [ ] **Step 5:** Commit: `Coaching: inviting and joining`

### Task 7: The coach's calendar

**Files:**
- Create: `src/lib/coaching/board.ts`, `src/app/[lang]/coach/(coach)/athletes/[id]/page.tsx`, `src/components/coaching/Board.tsx`, `BoardMonth.tsx`, `BoardList.tsx`, `BoardPanel.tsx`, `board.css`
- Test: `tests/coaching-board.test.mjs`
- Modify: both language files

**Interfaces:**
- Consumes: Task 1's helpers (`dayViews` with the runner's races), the plan and race routes, `listWorkouts`
- Produces:

```ts
export type Board = { today: string; focus: string; plan: Planned[]; picked: string | null; open: string | null; removed: Planned | null };
export type BoardAction =
  | { type: "loaded"; from: string; to: string; plan: Planned[] }   // replaces only the days it covers
  | { type: "focus"; day: string } | { type: "pick"; workoutId: string | null } | { type: "open"; id: string | null }
  | { type: "put"; planned: Planned }                               // placed, changed, moved or published
  | { type: "removed"; id: string } | { type: "restored"; planned: Planned };
export function startBoard(today: string, plan: Planned[]): Board;
export function board(s: Board, a: BoardAction): Board;
```

Behaviour:

- Desktop: the library on the left, Once UI's month on the right. Drag a workout to a day, or click it and then a day; both work from today on. Opening a planned workout shows it in the left panel. (call: past days can't be planned)
- Phone: a list by week, with earlier/later weeks.
- Clicking or tapping a day, on both, opens a menu as in augo: Workout, Rest, Note, Race. Note asks for a title, text and "Runner sees it" or "Only me". Race opens Task 8's race dialog.
- A day shows name, bars, time and "Draft" or "Published". Rest and not planned look different. Races show with a trophy, the main one stronger. Notes show their title; a private one has a lock and "Only me".
- The week line shows planned time, distance and climb, with "~" and "at least" as in the library, and "Publish week (3)" when there are drafts. A day's menu also has "Publish this day", for a change mid-week. Private notes are never counted.
- Nothing appears as saved before the server says so. A failed save says what happened and keeps the choice for another try.
- If publishing skipped something that changed elsewhere, the calendar reloads and says so.
- Remove has Undo. Removing a published workout says first that the runner will no longer see it.
- A 404 means coaching has ended: clear the runner's data from the screen and say so.

- [ ] **Step 1: Write the failing tests** for `board`: `loaded` replaces days in its range and keeps others; a late `loaded` doesn't drop a workout placed after it was asked for (keep a `put` with a version not in the reply); `put` replaces by id; `removed` then `restored` returns the same plan; `pick` closes the open workout, and `open` clears the pick.
- [ ] **Step 2:** Run `npm test`. Expected: they fail. Implement, run again. Expected: all pass.
- [ ] **Step 3:** Build the screens from the mockup's `CalendarMock.tsx`, with real data and words.
- [ ] **Step 4:** In the browser: plan a week by dragging, with a shared note and a private one, then the next one with the keyboard only. Publish one day, then the week. As the runner, check the private note isn't there. Repeat on a 375 px screen.
- [ ] **Step 5:** Check two tabs (change in one, publish in the other), a double click on a day, the network cut while placing, and coaching ended in another window.
- [ ] **Step 6:** Run the checks in Global Constraints and `npm run lint && npm test`. Commit: `Coaching: the coach's calendar`

### Task 8: Adjusting a planned workout, and races

**Files:**
- Modify: `src/components/coaching/WorkoutEditor.tsx`, `Library.tsx`, `BoardPanel.tsx`, the athlete page, both language files
- Create: `src/components/coaching/RaceDialog.tsx`

**Interfaces:**
- Consumes: `RacePicker`, `mainRace`, `seasonBlocks`, `getListedRace`, the `PUT`, `PATCH`, race and library routes
- Produces: `WorkoutEditor` gets `store: { save(w: Workout, base: Saved | null, requestId: string): Promise<Reply>; copy: boolean }`, where `Saved = Workout & { id: string; version: number }`. The library passes its own calls with `copy: true`; the calendar passes the planned ones with `copy: false`.

Behaviour:

- "Adjust" opens the editor in a wide dialog on the calendar, and says "Only for Vlada. Your library stays the same." On a published workout, Save says the runner sees it at once. Save has a second choice, "Save and add to library": it saves this copy and also creates a new library workout from it (its own `requestId`), never overwriting the one it came from.
- When the workout changed elsewhere, the calendar offers the newer version or "Save mine over it", since a copy would make two workouts that day.
- Move: drag it to another day, or pick a date in the panel.
- Coach or runner adds races, any number, and marks one as main, each with an optional note (target, start time). The main one shows in the header ("Jablanik Trail, in 18 weeks"); all show on their day. A race from mytrail.run uses the calendar's current date, so a moved race moves here too; if it's no longer listed, the saved details stay.
- The week line names the season phase from `seasonBlocks` for the main race, as a guide. No phase without a main race, or after it.
- "End coaching" is in the runner's header menu and asks first.

- [ ] **Step 1:** Give `WorkoutEditor` the `store` prop. Check that the library's editor behaves as before, including two tabs and "save as a copy".
- [ ] **Step 2:** Build adjusting, moving, the race and ending.
- [ ] **Step 3:** In the browser: adjust a placed workout and confirm the library one is unchanged; move one by dragging and one by date; save a planned workout to the library too and find it there; add a race from mytrail.run and one by hand, then switch the main one; check the phase for a race 18 weeks away, tomorrow and in the past.
- [ ] **Step 4:** Run the checks in Global Constraints and `npm run lint && npm test`. Commit: `Coaching: adjust workouts and races`

### Task 9: The runner's plan and settings

**Files:**
- Create: `src/app/[lang]/coach/training/page.tsx`, `src/app/[lang]/coach/settings/{layout,page}.tsx`, `src/app/[lang]/coach/settings/privacy/page.tsx`, `src/components/coaching/Training.tsx`, `SettingsMenu.tsx`, `AccountSettings.tsx`, `PrivacySettings.tsx`
- Modify: both language files

Behaviour:

- Plan: today first (name, total, bars, steps in words, the coach's notes and the day's shared notes), then the rest of this week and next week. Earlier and later weeks are one tap away. Rest, not planned and "{name} hasn't published this week yet" are three different messages.
- Races show on their days, the main one in the header. With no race, a quiet link to add one. With no active coach, past workouts stay and a line explains.
- Settings use augo's structure, with the two topics that have content now: Account (name, races, hours, days, injuries) and Privacy. Zones, watch and emails arrive with their steps, not as empty screens.
- Privacy: who the coach is, since when, what they see, and when consent was given; the assistant consent as a switch, with what it means; "End coaching"; download; delete. Ending and deleting ask first and say what stays. After deleting, the runner lands on the page explaining the pilot.

- [ ] **Step 1:** Build the pages.
- [ ] **Step 2:** In the browser as the runner: an empty plan, a week with drafts only, then published. Search the page's source and network replies for a draft's name and a private note's title. Expected: not found.
- [ ] **Step 3:** Change the injuries, reload as the coach. Download the data and read it. End the coaching, confirm the coach's open tab shows nothing after its next action. Join again, then delete.
- [ ] **Step 4:** Run the checks in Global Constraints and `npm run lint && npm test`. Commit: `Coaching: the runner's plan and settings`

### Task 10: Clean up, then try it

- [ ] **Step 1:** Commit `src/app/[lang]/coach/mock/` to a local branch, `mock/coaching`, then remove it from this one. Today, Run and Progress are sketched only there, and Željko hasn't seen them yet.
- [ ] **Step 2:** Run `npm run lint && npm test && npx tsc --noEmit && npm run build`. Expected: no errors, and `/coach/mock` is gone.
- [ ] **Step 3:** Fresh review of the whole branch, with the Review Focus list above.
- [ ] **Step 4:** Draft the privacy policy changes (what coaching stores, who sees it, the AI service for typed workouts, and the optional assistant consent) for Vlada. A qualified person checks them before anyone beyond Vlada joins.
- [ ] **Step 5: With Vlada's OK**, push and open a pull request. Confirm which database Vercel previews use before anything runs there.
- [ ] **Step 6: With Vlada's OK**, migrate that database and set `COACHING_ENABLED` for Preview only. Without an API key, hide the typing box first, so Željko doesn't meet a dead end. Give Željko a demo runner with `coaching-coach.mjs demo`.
- [ ] **Step 7:** Željko plans two real weeks for Vlada while Final Surge stays in use. Write in the spec what he still opened Final Surge for.

## Not in this step

- Runs, files, matching, done/partly/missed, effort and feeling, messages, the per-runner notebook and every email except the sign-in code: step 3. Until then Željko tells runners himself when a plan is out.
- Garmin, and connecting a watch while joining: step 4.
- Today, Progress and search: step 5.
- Zones and targets as a percentage of threshold, until Željko says whether and how he sets zones.
- Anything sent to a language model about a runner: step 4, and only with the assistant consent.
- Planning by typing, profile photos, a two-week view, a feedback widget (Željko tells Vlada directly during the pilot).
- What a new coach sees of a plan from an earlier coach. Today: nothing. The runner sees all of it.
