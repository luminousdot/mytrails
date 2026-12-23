// What the demo assistant understands and the numbers behind its answers.
// No AI: a question is matched to one of a few it can answer from the plan.
// Pure: no database, no React.
import { addDays, mondayOf, type Note, type Planned } from "./days.ts";
import type { Item } from "./workout";

/** Asked about one runner. */
export const RUNNER_QUESTIONS = ["week", "next", "load", "race", "notes"] as const;
/** Asked about all of the coach's runners. */
export const COACH_QUESTIONS = ["races", "plans"] as const;
export type Question = (typeof RUNNER_QUESTIONS)[number] | (typeof COACH_QUESTIONS)[number];

const RACE = /\b(races?|racing|trk[aeiu]|trkom)\b/;
// First match wins, so "notes from last week" is about notes.
const RUNNER: [Question, RegExp][] = [
  ["notes", /\bnotes?\b|belesk|belezak|napomen/],
  ["race", RACE],
  ["next", /\bnext\b|sledec|naredn/],
  ["load", /\b(last|past|four|month|history|load)\b|mesec|poslednj|prosl|protekl|istorij/],
  ["week", /\b(week|today|plan|planned|workouts?)\b|nedelj|danas|trening/],
];
const COACH: [Question, RegExp][] = [
  ["races", RACE],
  ["plans", /\b(plans?|week|ready)\b|nedelj|sprem/],
];

/** The question typed text is asking, or null. `text` is lower case without accents (`fold`). */
export const matchQuestion = (text: string, aboutRunner: boolean): Question | null =>
  (aboutRunner ? RUNNER : COACH).find(([, words]) => words.test(text))?.[0] ?? null;

/** The days of the plan a question about one runner needs. */
export function daysFor(question: Question, today: string): { from: string; to: string } | null {
  const monday = mondayOf(today);
  switch (question) {
    case "week": return { from: monday, to: addDays(monday, 6) };
    case "next":
    case "plans": return { from: addDays(monday, 7), to: addDays(monday, 13) };
    case "load": return { from: addDays(monday, -28), to: addDays(monday, -1) };
    case "notes": return { from: addDays(today, -60), to: today };
    default: return null;
  }
}

export type Week = { monday: string; workouts: Planned[]; items: Item[]; drafts: number };

/** One week's workouts in day order, and how many of its entries the runner can't see yet. */
export function weekFrom(plan: Planned[], monday: string): Week {
  const here = plan.filter((p) => p.day >= monday && p.day <= addDays(monday, 6));
  const workouts = here.filter((p) => p.kind === "workout" && p.workout).sort((a, b) => a.day.localeCompare(b.day));
  return { monday, workouts, items: workouts.flatMap((p) => p.workout!.items), drafts: here.filter((p) => p.status === "draft").length };
}

/** The last four whole weeks, oldest first. */
export const lastWeeks = (plan: Planned[], today: string): Week[] =>
  [-28, -21, -14, -7].map((n) => weekFrom(plan, addDays(mondayOf(today), n)));

/** The newest notes first. */
export const latestNotes = (plan: Planned[], count = 3): { day: string; note: Note }[] =>
  plan.flatMap((p) => (p.note ? [{ day: p.day, note: p.note }] : [])).sort((a, b) => b.day.localeCompare(a.day)).slice(0, count);

export const daysUntil = (day: string, today: string) =>
  Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
