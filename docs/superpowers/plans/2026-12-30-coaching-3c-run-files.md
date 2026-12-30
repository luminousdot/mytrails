# Runs from a watch file: implementation plan

**Goal:** a runner adds a FIT, GPX or zipped file and the figures fill themselves in.
**Spec:** [finished runs and messages](../specs/2026-12-30-finished-runs-and-messages-design.md), part 3.
**Shape:** `runFile.ts` reads a file in the browser into figures. `Report` carries `start`, `climb`, `heart`, `laps` beside what was typed. `coaching_runs` gets two columns. A run nobody planned is a row with `planned_id` null and a name.

## Review focus

- A 30-hour GPX, a truncated file, a photo renamed .fit: a clear message, never a frozen page.
- The same run as FIT and as GPX, or two saves at once: one run.
- A runner who has already reported by hand and then adds the file: nothing they wrote is lost.
- Another runner's run id in the address: 404.
- An empty or missing distance (treadmill): left out, not 0.

## Tasks

- [x] 1. `report.ts`: `Lap`, four new fields, `cleanReport`, `reportOf`, `bestMatch(planned, seconds)`. Tests.
- [x] 2. `runFile.ts`: `readRunFile(bytes)` for FIT, GPX, zip. Tests with files made in the test.
- [x] 3. `007_run_files.sql`, `saveRun`, `saveExtra`, `removeRun`, `runsOfDay`; export. Tests.
- [x] 4. Routes: `GET me/runs`, `PUT/DELETE me/runs/[id]` with `extra`.
- [x] 5. `ReportDialog` takes a file and a choice of workout; `Training` gets the button and shows unplanned runs.
- [x] 6. Coach: unplanned runs on the calendar, laps under the figures.
- [x] 7. Privacy draft, both languages, browser walk, production build.
