# Finished runs and messages

Step 3 of the [coaching spec](2026-12-17-coaching-design.md). Vlada, 30 Dec 2026: "finished runs and messages next". Status: **approved by Vlada, 30 Dec 2026.**

## Why

A coach can plan and publish, but hears nothing back. Until runs and messages are stored, Željko can't really coach here. This replaces the made-up runs and messages for real runners.

## Goals

- A runner reports a workout in under a minute, on a phone, without a watch.
- The coach sees it on the calendar, in the feed and under "needs attention".
- The two can write to each other, and a comment on a run is part of the same conversation.
- A run file from a watch fills in the numbers.

**Not now:** Garmin, voice notes, trends (Progress), import of past runs, sending anything about a runner to an AI model.

**It has failed if** runners stop reporting because it asks too much, or if a screen says something was sent or saved when it wasn't.

## Approaches

| | Trade-off |
|---|---|
| Keep the result on the planned workout | Least work, but a run without a plan has nowhere to go, and a coach's later edit would change what was reported |
| **Runs of their own, linked to the plan (proposed)** | One more table. Holds planned, unplanned and uploaded runs, and keeps the workout as it was when reported |
| Start with files from a watch | Real numbers from day one, but nothing works until the file reading does, and effort and pain still have to be asked |

## Part 1: mark a workout done

- Every published workout up to today gets **Završi trening** in the Today card and in the opened day. Future ones don't.
- First choice: done, partly, missed. The runner decides; nothing is marked missed for them. A past workout without a report simply has none.
- Done and partly ask for effort (1–10, with words, required), feeling (5 steps), pain (no, or where and how much), time and distance (optional), and a note. Workouts planned over 90 minutes also offer carbs per hour and stomach trouble, both optional.
- Missed asks only for an optional note.
- The runner can change or remove a report. The coach only reads it.
- Coach: a mark on the calendar entry, the report in the opened workout, a post in the feed, and "needs attention" for pain or a missed workout in the last 7 days.
- Figures nobody entered are left out, never estimated. Heart rate and climb wait for part 3.

## Part 2: messages

- One conversation per coach and runner. Text, up to 2,000 characters.
- A comment on a run is a message that names the run. It shows under the run and in the conversation.
- The five reactions already in the feed are stored, one of each per person per run.
- An unread mark on Messages, for both sides. An open conversation looks for new messages every 20 seconds and when the window is looked at again. No live connection yet. (call)
- An email says only that there is a new message and who wrote, never the text. At most one until the conversation is read, and it can be turned off on the Messages page. (call; a coach has no Settings page)
- A message that fails to send stays in the field with an error.
- When coaching ends, the coach loses access at once. The runner can still read the conversation, but nobody can write.

## Part 3: a file from a watch

- FIT and GPX. The numbers come from the file: time, distance, climb, pace, average heart rate.
- Matching follows the coaching spec: same local day, closest duration, and the runner can correct it. A run that fits nothing is unplanned and still asks for feedback.
- The same file twice adds nothing.
- Only the figures and laps are kept, not the GPS track, which would show where a runner lives. (call)
- How files are read gets its own short addition here before part 3 is built.

## Data

- `coaching_runs`: runner, optional planned workout, day, outcome, the workout as it was, time, distance, climb, heart rate, effort, feeling, pain, fuelling, note, source (by hand or file). One live run per planned workout.
- `coaching_messages`: coach, runner, author, text, optional run, time. `coaching_reads`: how far each side has read.
- `coaching_reactions`: run, person, reaction.
- Every statement for a coach checks the active link, as in `plan.ts`. A coach sees runs from the day their coaching started, not earlier ones. (call)
- Download and delete in Privacy include runs, messages and reactions.
- Demo runners keep their made-up runs, marked as demo. Real runners never get any, in development either.

## Privacy

Effort, pain, fuelling and heart rate are health data. The consent at joining already names runs, effort, pain and messages. The [privacy draft](2026-12-18-coaching-privacy-draft.md) is updated with each part. The coaching spec's rule stands: a qualified person checks the policy before anyone beyond Vlada joins as a runner.

## Building

Three pull requests, in this order. Each needs new tables on the live database before it is merged, and that waits for Vlada's yes each time.

Tests: one runner or coach can never read another's runs or messages, a report can't be saved twice, an ended coaching closes access, and file matching. Every screen is checked in light, dark, on a phone and in both languages.

## For Željko

1. What separates "partly" from "done" for him? Until then the runner decides.
2. His own words for effort 1–10. The mockup uses placeholders.
3. Are the carbs and stomach questions useful on every long run?
