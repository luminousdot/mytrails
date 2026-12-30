# Mark a workout done: plan

**Goal:** a runner reports a planned workout, and their coach sees it. Part 1 of the [spec](../specs/2026-12-30-finished-runs-and-messages-design.md). Built inline on `feat/finished-runs`.

**Shape:** a run is a row of its own in `coaching_runs`, linked to the planned workout, with a copy of the workout as it was. Real and demo runs share one type, `FeedRun`, so the feed, calendar and "needs attention" don't care which they get.

## Rules

- Only effort is required, and only for done and partly. What wasn't answered is `null` and is left out on screen: no answer about pain is never shown as "no pain".
- Only the runner's own, published, not removed workouts, up to today (Europe/Belgrade).
- A coach reads runs only through the active link, from the day it started.
- Removing a report deletes it. It is health data.
- Reactions and comments stay on demo runs only, until messages are stored (part 2).

## Tasks

- [x] 1. `db/coaching/005_runs.sql`; `src/lib/coaching/report.ts` (types, `cleanReport`, `asksFuel`, `needsAttention`, `mergeRuns`); `src/lib/coaching/runs.ts` (`saveRun`, `removeRun`, `myRuns`, `coachRuns`); export and delete in `plan.ts`, demo clean-up in `people.ts`. Tests in `tests/coaching-runs.test.mjs`.
- [x] 2. `PUT` and `DELETE /api/coaching/me/runs/[planned]`; runs in the coach's plan `GET`.
- [x] 3. Runner: `ReportDialog`, `RunResult`, the calendar, the Today card, the last week's unreported workouts, Activities.
- [x] 4. Coach: calendar mark, report in the opened workout, feed, Home. Made-up runs for real runners in development go.
- [x] 5. Words in both languages, Privacy texts, privacy draft.
- [x] 6. Tests, types, lint, production build, and a walk through both sides in light, dark, phone, sr and en.

## Most likely to bite

1. Saving twice, or from two windows: one report, the last one wins.
2. The coach edits or removes the workout after it was reported: the report keeps the workout as it was and can still be changed.
3. A draft, a future day or another runner's workout: refused.
4. A new coach: sees nothing from before their coaching.
5. The connection drops while saving: the form stays filled in and says so.

The live database needs `005_runs.sql` before this is merged, because deleting coaching data reads the new table.
