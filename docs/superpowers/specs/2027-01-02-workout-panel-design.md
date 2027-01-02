# Workouts beside the calendar

Date: 2 Jan 2027 · Branch: `feat/workout-panel` · Status: built for Vlada to review

Marked **(call)** = decided while building, not something Vlada said. Change any of them.

## Why

Vlada, 2 Jan: before the Claude chat is built, the coach's calendar can show a library of workouts instead. Categories (Long, Medium, Short, Hill run) that open to show their runs, and a small box to search or type something specific.

## What

- The panel on the right of a runner's calendar holds the coach's own library in groups, all closed at first, each with a count: Long, Medium, Short, Hills, Fartlek and tempo. The fifth group is there because the library already has those workouts. (call)
- It replaces the demo assistant and the flat library list that was left of the month, so the month is wider. An open calendar entry shows in the same panel. (call)
- A workout can be dragged to a day, or clicked and then a day. Picked, it also shows its steps and notes.
- The box at the bottom searches names, notes and tags. Where the server has a model key, it can also turn typed text into a workout, with the typing the Library page already has. Enter does that only when nothing matches. Without a key it is search only. (call)
- Up to 1024 px wide the panel is a drawer, opened with the Workouts button. A day's "Workout" dialog has the same groups.
- A tag decides the group. A workout without a tag that says it is placed by its length and efforts, so none is left out (`src/lib/coaching/groups.ts`).

## Example workouts

Ten more in `examples.ts`, 22 in all. They are common trail sessions written in our own words. Nothing is copied from paid plans or articles, and that stays the rule: this repository is public.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A (built)** | The calendar fills the panel, through a portal | Shares picking, dragging and new workouts with the calendar. Only there on the calendar |
| B | A panel on every coach screen, with its own copy of the library | Nothing to place a workout on elsewhere, and two copies that can disagree |
| C | Groups in the old list left of the month, assistant kept | Smallest change, but two side panels and a narrow month |
