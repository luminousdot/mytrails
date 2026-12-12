# Leg Strength Tool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free tool at `/[lang]/tools/leg-strength` with Željko Radović's 20-minute leg session (and a 10-minute Short version), season advice from the runner's saved races, and logging for signed-in runners.

**Architecture:**
- **Pure logic** lives in `src/lib/strength.ts`, with no runtime imports so `node --test` can load it. The season maths from `trail-tools.ts` is passed in as a function.
- **The log** is one doc per runner through `readDoc`/`writeDoc` (`strength/<userId>`), behind `src/app/api/strength/route.ts`.
- **The page** is a server route that loads races, plus one client component.

**Tech Stack:** Next.js App Router, Once UI (`@once-ui-system/core`), Better Auth (`authClient.useSession`), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-12-leg-strength-design.md`

## Global Constraints

- Once UI components only. Read `node_modules/@once-ui-system/core/AGENTS.md` before writing UI, and run `npx once-ui-validate-ai-code` on new `.tsx` files.
- Every UI string goes in `src/i18n/en.ts` and `src/i18n/sr.ts` (Serbian, Latin script; `sr` is typed `Dictionary`, so keys must match). Every internal link goes through `localePath(lang, …)`.
- No component borders. No red, orange or blue. Manrope (already global). Check light and dark, on a phone and on a desktop.
- Route paths are English in both languages: `/tools/leg-strength`.
- Nothing is pushed, deployed or merged until Vlada has tried it on `http://localhost:3107`. Dev server: `npm run dev -- -p 3107`. Never run `next build` while the dev server is running.
- Work happens in the worktree `~/Projects/mytrails/.worktrees/strength`, on branch `feat/strength`. Install with `npm ci` there first.
- Session doses, copied from the spec:
  - **Full:** warm-up 2 min; step-up 3×6 each leg; slow step-down 3×6 each leg, 3 s down; Romanian deadlift 3×8; single-leg calf raise 3×10 each leg; balance 30 s each side.
  - **Short:** slow step-down and calf raise, 2 sets each, same reps.

## Review Focus

1. **The day after a race**: a race that ended yesterday must give "rest", not the next race's base phase. Pinned by `seasonFor` tests in Task 1.
2. **A week across months or years** (Sunday 3 Jan, Monday 28 Dec): the weekly count must use Monday-start weeks in local dates. Pinned by `weekStart` tests in Task 1.
3. **A bad or hostile PUT body** (strings for weights, 10 000 sessions, unknown exercise ids): it must be cleaned or rejected, never stored as sent. Pinned by `sanitizeLog` tests in Task 1, used by Task 2.
4. **A saved race with no distance in km, or no saved races at all**: the page shows off-season advice and doesn't crash. Pinned in Task 1 (`seasonFor` with `[]` and with `km: 0`).
5. **Signed out, or the session expires mid-workout**: Finish must not lose the entry silently. If the PUT returns 401, show the sign-in line and keep the inputs. This is Task 4, step 5.

---

### Task 1: Session data and season/log logic

**Files:**
- Create: `src/lib/strength.ts`
- Test: `tests/strength.test.mjs`

**Interfaces:**
- Produces (all exported from `src/lib/strength.ts`):
  ```ts
  export type ExerciseId = "stepup" | "stepdown" | "rdl" | "calf" | "balance";
  export type Version = "full" | "short";
  export type Item = { id: ExerciseId | "warmup"; sets: number; reps: number; unit: "reps" | "repsPerLeg" | "secondsPerSide" | "minutes"; downSeconds?: number; weighted: boolean };
  export const WEIGHTED: ExerciseId[]; // ["stepup","stepdown","rdl","calf"]
  export function sessionFor(version: Version, sets: 2 | 3): Item[];
  export type Phase = "base" | "build" | "peak" | "taper" | "race" | "recover"; // same strings as trail-tools
  export type Block = { phase: Phase; start: string; end: string; weeks: number };
  export type SeasonRace = { id: string; date: string; km: number };
  export type Planner = (today: string, raceDate: string, km: number) => { blocks: Block[]; recoverWeeks: number };
  export type Season = { race: SeasonRace | null; phase: Phase | null; daysToRace: number | null; daysSinceRace: number | null };
  export function seasonFor(today: string, races: SeasonRace[], plan: Planner): Season;
  export type Advice = { target: number; extra: number; version: Version; sets: 2 | 3; raceWeek: boolean; rest: boolean };
  export function adviceFor(season: Season): Advice;
  export type LoggedSession = { date: string; version: Version; sets: 2 | 3; weights: Partial<Record<ExerciseId, number>>; clean: ExerciseId[] };
  export type StrengthLog = { weights: Partial<Record<ExerciseId, number>>; sessions: LoggedSession[] };
  export const EMPTY_LOG: StrengthLog;
  export const MAX_SESSIONS = 200;
  export function weekStart(date: string): string; // Monday, "YYYY-MM-DD"
  export function sessionsThisWeek(log: StrengthLog, today: string): number;
  export function addWeightHint(log: StrengthLog, id: ExerciseId): boolean;
  export function sanitizeLog(x: unknown): StrengthLog | null;
  ```
- Dates are local `"YYYY-MM-DD"` strings everywhere, as in `trail-tools.ts`. The file has **no runtime imports**: `Planner` is how the page passes in `seasonBlocks` and `phaseWeeks`.

- [ ] **Step 1: Write the failing tests** in `tests/strength.test.mjs`. Import `* as S from "../src/lib/strength.ts"` and `* as T from "../src/lib/trail-tools.ts"`, and build the planner as `const plan = (today, d, km) => ({ blocks: T.seasonBlocks(today, d, km), recoverWeeks: T.phaseWeeks(km).recover })`.

  ```js
  test("full session doses", () => {
    const f = S.sessionFor("full", 3);
    assert.deepEqual(f.map((i) => i.id), ["warmup", "stepup", "stepdown", "rdl", "calf", "balance"]);
    assert.deepEqual(f.find((i) => i.id === "stepup"), { id: "stepup", sets: 3, reps: 6, unit: "repsPerLeg", weighted: true });
    assert.equal(f.find((i) => i.id === "stepdown").downSeconds, 3);
    assert.equal(f.find((i) => i.id === "rdl").reps, 8);
    assert.equal(f.find((i) => i.id === "calf").reps, 10);
    assert.deepEqual(f.find((i) => i.id === "balance"), { id: "balance", sets: 1, reps: 30, unit: "secondsPerSide", weighted: false });
    assert.deepEqual(f.find((i) => i.id === "warmup"), { id: "warmup", sets: 1, reps: 2, unit: "minutes", weighted: false });
  });
  test("peak uses 2 sets on full; short is always 2 sets of step-downs and calf raises", () => {
    assert.ok(S.sessionFor("full", 2).filter((i) => i.weighted).every((i) => i.sets === 2));
    const s = S.sessionFor("short", 3);
    assert.deepEqual(s.map((i) => [i.id, i.sets, i.reps]), [["stepdown", 2, 6], ["calf", 2, 10]]);
  });
  test("no races, or a race with no km, is off season", () => {
    assert.deepEqual(S.seasonFor("2026-12-12", [], plan), { race: null, phase: null, daysToRace: null, daysSinceRace: null });
    assert.equal(S.seasonFor("2026-12-12", [{ id: "x", date: "2027-04-25", km: 0 }], plan).race, null);
    assert.deepEqual(S.adviceFor(S.seasonFor("2026-12-12", [], plan)), { target: 2, extra: 1, version: "full", sets: 3, raceWeek: false, rest: false });
  });
  test("picks the next race and its phase", () => {
    const races = [{ id: "jab", date: "2027-04-25", km: 34 }, { id: "div", date: "2027-03-07", km: 15 }];
    const s = S.seasonFor("2026-12-12", races, plan);
    assert.equal(s.race.id, "div");
    assert.equal(s.phase, "base");
    assert.equal(s.daysToRace, 85);
  });
  test("race week and the day after a race", () => {
    const r = [{ id: "div", date: "2027-03-07", km: 15 }, { id: "jab", date: "2027-04-25", km: 34 }];
    const week = S.seasonFor("2027-03-02", r, plan);
    assert.equal(week.phase, "race");
    assert.equal(S.adviceFor(week).raceWeek, true);
    assert.equal(S.adviceFor(week).target, 0);
    const after = S.seasonFor("2027-03-08", r, plan);
    assert.equal(after.race.id, "div");
    assert.equal(after.phase, "recover");
    assert.equal(after.daysSinceRace, 1);
    assert.deepEqual(S.adviceFor(after), { target: 0, extra: 0, version: "short", sets: 2, raceWeek: false, rest: true });
    const later = S.seasonFor("2027-03-16", r, plan); // 9 days after, still within 2 recovery weeks
    assert.deepEqual(S.adviceFor(later), { target: 1, extra: 0, version: "short", sets: 2, raceWeek: false, rest: false });
    assert.equal(S.seasonFor("2027-03-22", r, plan).race.id, "jab"); // recovery over
  });
  test("advice per phase", () => {
    const at = (phase) => S.adviceFor({ race: { id: "x", date: "2027-06-01", km: 50 }, phase, daysToRace: 30, daysSinceRace: null });
    assert.deepEqual(at("build"), { target: 2, extra: 0, version: "full", sets: 3, raceWeek: false, rest: false });
    assert.deepEqual(at("peak"), { target: 2, extra: 0, version: "full", sets: 2, raceWeek: false, rest: false });
    assert.deepEqual(at("taper"), { target: 1, extra: 0, version: "short", sets: 2, raceWeek: false, rest: false });
    assert.deepEqual(at("base"), { target: 2, extra: 1, version: "full", sets: 3, raceWeek: false, rest: false });
  });
  test("weeks start on Monday, across months and years", () => {
    assert.equal(S.weekStart("2026-12-12"), "2026-12-07");
    assert.equal(S.weekStart("2026-12-07"), "2026-12-07");
    assert.equal(S.weekStart("2027-01-03"), "2026-12-28");
    const log = { weights: {}, sessions: [
      { date: "2026-12-27", version: "full", sets: 3, weights: {}, clean: [] },
      { date: "2026-12-28", version: "short", sets: 2, weights: {}, clean: [] },
      { date: "2027-01-02", version: "full", sets: 3, weights: {}, clean: [] },
    ] };
    assert.equal(S.sessionsThisWeek(log, "2027-01-03"), 2);
  });
  test("add-weight hint looks at the last two sessions that included the exercise", () => {
    const s = (date, version, clean) => ({ date, version, sets: 3, weights: {}, clean });
    const log = { weights: {}, sessions: [s("2026-12-01", "full", ["rdl", "calf"]), s("2026-12-03", "short", ["calf"]), s("2026-12-05", "full", ["rdl"])] };
    assert.equal(S.addWeightHint(log, "rdl"), true);   // 12-01 and 12-05 both clean; the short one skipped it
    assert.equal(S.addWeightHint(log, "calf"), false); // 12-05 included calf and wasn't clean
    assert.equal(S.addWeightHint({ weights: {}, sessions: [s("2026-12-05", "full", ["rdl"])] }, "rdl"), false);
  });
  test("sanitizeLog cleans or rejects", () => {
    assert.equal(S.sanitizeLog(null), null);
    assert.equal(S.sanitizeLog({ weights: "x", sessions: [] }), null);
    const many = Array.from({ length: 250 }, (_, i) => ({ date: "2026-12-01", version: "full", sets: 3, weights: {}, clean: [] }));
    assert.equal(S.sanitizeLog({ weights: {}, sessions: many }).sessions.length, 200);
    const dirty = { weights: { rdl: 16, bogus: 5, calf: "9", stepup: -3, stepdown: 900 }, sessions: [
      { date: "2026-12-01", version: "full", sets: 3, weights: { rdl: 16 }, clean: ["rdl", "nope"] },
      { date: "yesterday", version: "full", sets: 3, weights: {}, clean: [] },
      { date: "2026-12-02", version: "huge", sets: 3, weights: {}, clean: [] },
    ] };
    assert.deepEqual(S.sanitizeLog(dirty), { weights: { rdl: 16 }, sessions: [{ date: "2026-12-01", version: "full", sets: 3, weights: { rdl: 16 }, clean: ["rdl"] }] });
  });
  ```

- [ ] **Step 2: Run it and see it fail**
  Run: `node --test --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/strength.test.mjs`
  Expected: FAIL, cannot find module `src/lib/strength.ts`.

- [ ] **Step 3: Implement `src/lib/strength.ts`** to the interfaces above, as pure functions with no runtime imports. Copy the local-date helpers' approach from `trail-tools.ts` (do not import them).
  - **`seasonFor`:**
    - Keep races with `km > 0`.
    - First choose a "recovering" race: `date < today`, and `today <= date + recoverWeeks*7` days. If several, take the latest.
    - Otherwise choose the earliest race with `date >= today`.
    - **Phase:** `"race"` when `0 <= daysToRace <= 6`. `"recover"` for a recovering race. Otherwise, the phase of the block from `plan(...).blocks` that contains today, or `"base"` when today comes before the first block.
  - **`adviceFor`:** a table that follows the tests.
  - **`sanitizeLog`:**
    - Weights must be finite numbers from 0 to 300 and keyed by a `WEIGHTED` id. Anything else is dropped.
    - Each session needs a date matching `/^\d{4}-\d\d-\d\d$/`, a version of `"full"` or `"short"`, and `sets` of 2 or 3. Sessions that fail are dropped.
    - `clean` keeps only known ids.
    - Keep the newest `MAX_SESSIONS` sessions, sorted by date.
    - Return `null` when the top-level shape is wrong.

- [ ] **Step 4: Run the tests and see them pass**
  Run: `npm test`
  Expected: all suites pass, including `strength.test.mjs`.

- [ ] **Step 5: Commit**
  ```bash
  git add src/lib/strength.ts tests/strength.test.mjs
  git commit -m "Leg strength: session data, season advice and log rules"
  ```

### Task 2: Log API

**Files:**
- Create: `src/app/api/strength/route.ts`

**Interfaces:**
- Consumes: `sanitizeLog`, `EMPTY_LOG`, `StrengthLog` (Task 1); `getSession` (`src/lib/auth/session.ts`); `readDoc`, `writeDoc` (`src/lib/store.ts`).
- Produces:
  - `GET /api/strength` → `{ log: StrengthLog | null }`, with `null` when signed out.
  - `PUT /api/strength` with body `{ log: StrengthLog }` → `{ log: StrengthLog }`. Returns 401 `{ error: "signed out" }` when signed out, and 400 `{ error: "bad log" }` when `sanitizeLog` returns null.

- [ ] **Step 1: Implement the route,** mirroring `src/app/api/saved/route.ts`. The key is `` `strength/${userId}` ``. Run the body through `sanitizeLog` before `writeDoc`, and return the cleaned log.
- [ ] **Step 2: Verify by hand** with the dev server running in the worktree (`npm run dev -- -p 3107`):
  - Run `curl -s localhost:3107/api/strength`. Expected: `{"log":null}`.
  - Run `curl -s -X PUT -H 'content-type: application/json' -d '{"log":{"weights":{},"sessions":[]}}' -o /dev/null -w '%{http_code}' localhost:3107/api/strength`. Expected: `401`.
- [ ] **Step 3: Commit**: `git add src/app/api/strength && git commit -m "Leg strength: log API"`

### Task 3: The public page (signed out)

**Files:**
- Modify: `src/components/tools/ToolBits.tsx`. Widen `ToolKey` to `ToolName | "strength"`, and add `{ key: "strength", path: "/tools/leg-strength", icon: …, group: "plan" }` to `TOOLS`. For the icon, use a name already in the app's icon registry (find it with `grep -rn "trendUp" src/resources`); if a fitting icon such as a dumbbell is missing, register it there from the same icon set. Leave `src/lib/tool-inputs.ts` alone: the tool stays out of the email-report flow. Check that `ToolCards`' grid still lays out with six cards: `columns` default `"5"` → pass `"3"` from the hub if it looks unbalanced.
- Modify: `src/lib/races.ts`. Add `getStrengthRaces(): Promise<Race[]>`, the same light shape and caching as `getToolRaces`. It also keeps races that ended in the last 35 days, so a recovering race can still be found.
- Modify: `src/i18n/en.ts`, `src/i18n/sr.ts`. Add `tools.strength` (see the keys below).
- Create: `src/app/[lang]/tools/leg-strength/page.tsx`, the same shape as `season-planner/page.tsx`. It uses `getStrengthRaces()` and indexable metadata from `t.tools.strength.title` and `.short`.
- Create: `src/components/tools/LegStrength.tsx`, a client component: `LegStrength({ races }: { races: Race[] })`.

**Interfaces:**
- Consumes: `sessionFor`, `seasonFor`, `adviceFor`, `Item`, `Season` (Task 1); `seasonBlocks` and `phaseWeeks` (`trail-tools.ts`), wrapped as the `Planner`; `useSavedRaces().ids` (`lib/saved-races.ts`); `useToday` (copy the pattern from `SeasonPlanner.tsx`; the server render has no "today").
- Race → `SeasonRace`: `{ id: race.id, date: race.date_start, km: max distance_km }`, keeping only saved ids.
- i18n keys under `tools.strength` (`en` values shown; write natural Serbian for `sr`):
  - `title: "Leg strength for trail"`
  - `short: "One 20-minute session for climbs and descents, and how often to do it this season."`
  - `lead`: one or two sentences crediting Željko Radović (Vert.run) and the four movements
  - `full: "Full · 20 min"`, `shortVersion: "Short · 10 min"`
  - `load: "Heavy enough that the last two reps are hard, with clean form. Rest about two minutes between sets. Start lighter than you think for the first two or three weeks."`
  - `home: "No gym needed: a backpack with books or water bottles is your weight, the stairs are your box."`
  - `items`: one `{ name, cue }` each for `warmup`, `stepup`, `stepdown`, `rdl`, `calf`, `balance`. The cues follow the spec's table.
  - `dose`: templates `reps: "{sets} × {reps}"`, `repsPerLeg: "{sets} × {reps} each leg"`, `down: "{s} s down"`, `secondsPerSide: "{reps} s each side"`, `minutes: "{reps} min"`
  - `offSeason: "Off season: 2–3 sessions a week, your heaviest of the year."`
  - `nextRace: "{race} · {weeks}"` (reuse `plural` for weeks) and `phase`: one line per `Phase` + `"rest"`. Each line says the advice: build "2 a week, keep it heavy", peak "2 a week, 2 sets", taper "1 short session a week, nothing new, nothing to failure", race "Race week: no heavy strength. A bit of mobility if you like.", recover "1 short session a week to start again", rest "Take this week off strength."
  - `addRace: "Add a race to My races to see your season."`
  - `signIn: "Sign in with Strava to log sessions and weights."`
- What it renders, top to bottom:
  1. A one-row season line (the season text, plus `addRace` as a link to `/` when there's no race).
  2. A Full/Short `SegmentedControl`, defaulting to `adviceFor(...).version`.
  3. The session as a list of rows: name, dose, cue.
  4. The `load` and `home` lines.
  5. The `signIn` line with a `Button` to `localePath(lang, "/login") + "?next=" + encodeURIComponent(pathname)`.

  In race week, the race-week line comes first and the session stays visible.

- [ ] **Step 1:** Read `node_modules/@once-ui-system/core/AGENTS.md`. Then add `getStrengthRaces`, the i18n keys (en + sr), the `TOOLS` entry and the page.
- [ ] **Step 2:** Build `LegStrength.tsx` (signed-out view only).
- [ ] **Step 3: Verify**
  - Run `npx tsc --noEmit && npm run lint && npx once-ui-validate-ai-code src/components/tools/LegStrength.tsx`. Expected: no errors.
  - In the browser at `localhost:3107/en/tools/leg-strength` and `/sr/tools/leg-strength`:
    - The session shows six rows.
    - The Short switch shows two rows, with "2 × 6 each leg · 3 s down" and "2 × 10 each leg".
    - The card appears on `/en/tools` and in the Tools menu.
    - Check in light and dark, and at 375 px wide.
- [ ] **Step 4: Verify the season line.** Save Divča Winter Trail from its race page. The tool then shows Divča, the weeks to go and the base line. Unsave it, and "Off season" plus the add-race link show.
- [ ] **Step 5: Commit**
  ```bash
  git add src/components/tools src/lib/races.ts src/i18n src/app/\[lang\]/tools/leg-strength
  git commit -m "Leg strength: public tool page"
  ```

### Task 4: Logging for signed-in runners

**Files:**
- Create: `src/lib/strength-log.ts`, a client hook.
- Modify: `src/components/tools/LegStrength.tsx`
- Modify: `src/i18n/en.ts`, `src/i18n/sr.ts`

**Interfaces:**
- Consumes: `GET`/`PUT /api/strength` (Task 2); `sessionsThisWeek`, `addWeightHint`, `WEIGHTED`, `MAX_SESSIONS`, `StrengthLog`, `LoggedSession` (Task 1); `authClient.useSession()`.
- Produces: `useStrengthLog(): { log: StrengthLog | null; signedIn: boolean; finish(s: LoggedSession): Promise<"ok" | "signed-out" | "error"> }`.
  - `log` is `null` while loading or when signed out.
  - `finish` appends the session, sets `weights` to the session's weights, PUTs, and replaces `log` with the server's answer.
- i18n keys added under `tools.strength`:
  - `week: "This week"`, `weekDone: "Done for this week"`
  - `kg: "kg"`, `bodyweight: "0 = bodyweight"`
  - `clean: "All sets clean"`, `addWeight: "Add a little weight next time"`
  - `finish: "Finish session"`, `saved: "Saved"`, `saveError: "Couldn't save. Try again."`
  - `signedOut: "You were signed out. Sign in and press Finish again: your entries are kept."`
  - `history: "Recent sessions"`

- [ ] **Step 1:** Implement `useStrengthLog`. It fetches once per user id (the same guard as `useSavedRaces`), and `finish` returns `"signed-out"` on a 401.
- [ ] **Step 2:** In `LegStrength`, when signed in:
  - **Week row:** the week dots. `target` dots are solid when done, `extra` dots are lighter. Show `weekDone` once `count >= target`.
  - **Weighted rows:** each gets a kg `NumberInput` (pre-filled from `log.weights`, minimum 0, maximum 300, step 0.5), a `clean` checkbox, and the `addWeight` hint when `addWeightHint` is true.
  - **Finish:** the `Finish session` button builds a `LoggedSession` for today, with the current version, `sets`, the weights of the shown rows, and the clean ids.
  - **History:** the last 5 sessions, newest first, each with date, version and weights.
- [ ] **Step 3:** After Finish, show `saved` and clear the clean ticks. Weights stay.
- [ ] **Step 4: Verify in the browser** (local accounts use SQLite):
  - Sign in with Strava at `localhost:3107/en/login`. Strava sign-in is Vlada's to complete in their own browser, so ask them if it's needed.
  - Do a Full session with weights. The dot fills.
  - Reload: the weights are pre-filled and the history shows one row.
  - Open the page in a second browser profile with the same account: it shows the same log.
- [ ] **Step 5: Verify the 401 path.** Sign out in another tab, then press Finish. Expected: the `signedOut` message shows and the inputs keep their values.
- [ ] **Step 6:** `npx tsc --noEmit && npm run lint && npm test`, then commit:
  ```bash
  git add src/lib/strength-log.ts src/components/tools/LegStrength.tsx src/i18n
  git commit -m "Leg strength: log sessions and weights for signed-in runners"
  ```

### Task 5: Blog link and final check

**Files:**
- Modify: `content/blog/strength-training.en.mdx`, `content/blog/strength-training.sr.mdx`

- [ ] **Step 1:** Above the existing `<Cta href="/">`, add `<Cta href="/tools/leg-strength">Try the 20-minute session</Cta>` (sr: `<Cta href="/tools/leg-strength">Probaj trening od 20 minuta</Cta>`). Check how `Cta` resolves `href` with the locale. If it doesn't add the language, match what other posts do.
- [ ] **Step 2: Final pass on localhost.**
  - Check `/en` and `/sr` in light and dark, at 375 px and on a desktop.
  - Check signed out and signed in.
  - Check with no saved race, a saved upcoming race and (by setting the date in the test, not in the browser) the race-week state.
  - Run `npm test`, `npm run lint` and `npx tsc --noEmit`. All must be clean.
- [ ] **Step 3: Commit:** `git commit -am "Blog: link the strength post to the leg strength tool"`. Then stop and hand over to Vlada for local testing. Don't push.
