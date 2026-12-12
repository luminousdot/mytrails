# Leg strength tool

Date: 12 Dec 2026 · Branch: `feat/strength` · Status: draft for Vlada's review

## Why

Vlada wants a minimal approach to leg strength for trail runners, as part of mytrail.run rather than a separate app. The source is Vert.run coach Željko Radović's video "Strength Training for Trail Runners: 4 Moves and a 20-Minute Session" (https://www.youtube.com/watch?v=ES42PCUBrjs). Željko already wrote the blog post `content/blog/strength-training.*.mdx` for us. The tool turns that advice into something a runner does twice a week, and gives runners a reason to sign in.

It is tested locally (`npm run dev -- -p 3107`) before anything ships.

## Goals

- One session, done well: four movements (step-up, slow step-down, Romanian deadlift, single-leg calf raise) plus single-leg balance, in a 20-minute **Full** version and a 10-minute **Short** version.
- Open to everyone, with no sign-in needed to read and do the session.
- Signed-in runners (Strava) also get:
  - which season they are in, from their next race in My races
  - a weekly session count with ticks
  - one weight per exercise, with a nudge to add weight
- Serbian and English, light and dark.

## Non-goals

- Day-by-day scheduling, a long-run day setting, or reminders. The weekly count is enough (Vlada, 12 Dec).
- A choice of exercises, other workouts, upper body, core or plyometrics.
- Video or animation for each exercise.
- Sets and reps logged one by one, RPE, or charts.

## Anti-goals

- It grows into a training-plan app. If a feature needs more than one sentence to explain, it doesn't belong here.
- Logging feels like homework. Doing the session must never need more than ticking what you did.
- It contradicts Željko's advice: lots of light reps, heavy strength in race week, or strength stopped in race season.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A (picked)** | Open to everyone. Logging and the season come with Strava sign-in. | Search, the blog and social links all reach the tool. Signing in buys something real. A little more to build than B. |
| B | Signed-in only | Simplest, but it hides the tool from most visitors. That is the trailos mistake noted in `2026-11-27-feature-ideas.md`. |
| C | No accounts, browser only | Quick to build, but no sync between phone and desktop. |

Vlada picked A on 12 Dec. Building it as a separate app on goblin (`~/Projects/trail-legs`) was considered first and dropped: it belongs in the product.

## The session

**Full (about 20 min)**

| # | Exercise | Dose | Cue (one line) |
|---|---|---|---|
| 0 | Warm-up: leg swings, glute bridges | 2 min | Easy, just get warm. |
| 1 | Step-up | 3 × 6 each leg | Push through the front leg; the back leg barely helps. Climbing. |
| 2 | Slow step-down | 3 × 6 each leg, 3 s down | Lower over three seconds and touch the floor lightly. Descending. |
| 3 | Romanian deadlift | 3 × 8 | Soft knees, hips back, weight close to the legs, stand by driving the hips forward. |
| 4 | Single-leg calf raise | 3 × 10 each leg | On a step edge. All the way up, short pause, slowly down. Two legs until one is easy. |
| 5 | Balance on one leg | 30 s each side | Barefoot if you can. |

**Short (about 10 min):** slow step-downs and single-leg calf raises, 2 sets each, the same reps. This is for recovery weeks, taper weeks and busy weeks.

**Load rule** (shown once, near the top): heavy enough that the last two reps are hard, with clean form. Rest about two minutes between sets. Start lighter than you think for the first two or three weeks. At home, a backpack with books or water bottles is the weight, and the stairs are the box.

The doses come from the video. Željko's blog post gives a longer 45-minute sample session. The tool deliberately shows the 20-minute version, and the post gets one line linking to the tool (see Blog link).

## Season → sessions a week

This reuses `seasonBlocks(today, raceDate, raceKm)` from `src/lib/trail-tools.ts`. Its phases map to the video's advice:

| Phase from `seasonBlocks` | Sessions a week | Version |
|---|---|---|
| no race, or `base` | 2–3 | Full |
| `build` | 2 | Full |
| `peak` | 2 | Full, 2 sets instead of 3 |
| `taper` | 1 | Short |
| race week (the 7 days ending on race day) | 0 | none: "no heavy strength, a bit of mobility if you like" |
| `recover` | 0 for the first week, then 1 | Short |

**Weekly target** *(my call)*: the lower number is the target and the higher one is an optional extra dot. In base that's ●●○ with the third dot shown lighter, and the week counts as done at 2. A Short session counts toward the target like a Full one.

**The version is suggested, not locked** *(my call)*:
- The season pre-selects Full or Short, and peak pre-selects 2 sets. The Full/Short switch overrides it, and the log records what was actually done.
- In race week the page shows the "no heavy strength" line first, but the session stays usable and loggable.

The "race" is the runner's **next upcoming race in My races**. **After a race** *(my call)*: a saved race whose recovery window (`phaseWeeks(km).recover` weeks after race day) hasn't ended yet takes priority over the next one, so the recover rule actually shows. This means the page loads past saved races too, not only `getToolRaces()`, which drops races that have already happened. If it has several distances, the tool uses the longest. A small race picker can switch to another saved race, through the existing race/distance pickers in `components/tools/ToolBits.tsx`. With no saved race, the tool says "Off season: 2–3 sessions a week" and offers a link to add a race.

The season is worked out from the browser's saved races too, so signed-out runners with saved races see it as well. Saved races already live in the browser (`lib/saved-races.ts`).

## Logging (signed-in)

- **This week:** dots for the target (for example ●●○ for 2 of 3). A session counts when the runner presses **Finish session**. A week runs Monday to Sunday.
- **Weight per exercise:** one number in kg per exercise (0 means bodyweight), pre-filled from last time. No weight for warm-up or balance.
- **Clean:** each exercise row has a tick for "all sets clean". If an exercise was ticked clean in the last two sessions *that included it* (my call: Short sessions skip step-ups and deadlifts), its row shows a quiet hint: "Add a little weight next time".
- **History:** the last few sessions as a compact list (date, version, weights). No charts.

**Storage:** one doc per runner through `readDoc`/`writeDoc` in `src/lib/store.ts`, key `strength/<userId>`. Locally that is a file, in production a Postgres row, the same as `saved/<userId>`. The API route is `src/app/api/strength/route.ts`, with GET and PUT, the signed-in session required and the body validated and capped, the same way as `api/saved/route.ts`.

Shape:

```ts
type StrengthLog = {
  weights: Record<ExerciseId, number>;          // last used kg
  sessions: { date: string; version: "full" | "short"; sets: 2 | 3; weights: Record<ExerciseId, number>; clean: ExerciseId[] }[];
};
```

Keep at most 200 sessions.

**Signed out:** the session is fully usable, but Finish, weights and ticks are replaced by one line: "Sign in with Strava to log sessions and weights", which leads to `/login?next=…`. *(Builder's call: whether signed-out runners can also log to the browser the way saved races do. The default is no, to keep it simple. Vlada picked A: logging comes with sign-in.)*

## Where it lives

- **Route:** `src/app/[lang]/tools/leg-strength/page.tsx` → `/sr/tools/leg-strength`, `/en/tools/leg-strength`. Route paths are English in both languages, like the rest of the app.
- **The tools hub and the Tools mega menu:** a card in the "plan" group, through the list in `ToolCards`. *(My call)*: the tool stays out of the "email me my results" lead flow (`tool-inputs.ts`, `tool-report.ts`, `tool-leads.ts`). Widen the `TOOLS` card type so a tool can be listed without a report. Strava sign-in is this tool's way of saving results.
- **Blog link:** one `<Cta>` at the end of `strength-training.en.mdx` and `.sr.mdx` that points to the tool.
- Page metadata in both languages, and indexable (it's public).

## UI rules (from the repo's CLAUDE.md)

- Once UI components only. Read `node_modules/@once-ui-system/core/AGENTS.md` first, and run `npx once-ui-validate-ai-code`.
- Every string goes in `src/i18n/en.ts` and `sr.ts` (Serbian, Latin script). Every link goes through `localePath`.
- No component borders, and no red, orange or blue. Manrope. Check light and dark, on a phone and on a desktop.
- The page leads with the session. The season line and the week dots sit above it in one compact row, not a dashboard.

## Testing

- Unit tests (`node --test`, in the style of `tests/trail-tools.test.mjs`):
  - the phase → sessions/version mapping
  - the race-week rule
  - the "add weight" hint rule
  - week counting from Monday to Sunday
- These live in a pure `src/lib/strength.ts`.
- **Locally in the browser:**
  - signed out, with no saved race and with a saved race
  - signed in with Strava: finish a session, reload, then check on a second browser that it synced
  - Full/Short switch, both languages, light and dark, a phone viewport
- Nothing is deployed or merged until Vlada has tried it on localhost.

## Left to the builder

- The exact layout and components within the UI rules.
- Serbian wording (natural Latin-script Serbian, matching the blog post's terms).
- Copy for the one-line cues, kept to the meaning above.

## Addendum (12 Dec 2026): picking a race on the tool

Approved by Vlada ("A + C"):

- **A, search:** with no race set, or after "Change race", the season box shows a race search over the tool's races (from 35 days ago onward), matching name, city and country. Picking one saves it to My races and makes it the season race.
- **C, not listed:** "My race isn't listed" opens a date + distance (1–400 km) form. The race is kept in this browser (`mytrails:strength:own-race`), shown as "Your race · N km", and takes priority over saved races until removed. Validated by `ownRace()`.
