"use client";
// What the calendar's parts share: the actions Board offers them, and day words.
import type { Board } from "../../lib/coaching/board";
import type { FeedRun } from "../../lib/coaching/report";
import { mainRace, type Planned, type Race } from "../../lib/coaching/days";
import { weekPhase, type Phase } from "../../lib/trail-tools";
import type { SavedWorkout } from "../../lib/coaching/library";

export type BoardApi = {
  s: Board;
  races: Race[];
  workouts: SavedWorkout[];
  /** What the runner reported. */
  runs: FeedRun[];
  pending: Set<string>;
  /** The runner's own calendar: nothing to plan, and everything in it is published. */
  readOnly?: boolean;
  canPlan: (day: string) => boolean;
  pick: (workoutId: string | null) => void;
  open: (id: string | null) => void;
  focus: (day: string) => void;
  place: (day: string, workoutId: string) => void;
  openDay: (day: string) => void;
  move: (p: Planned, day: string) => void;
  remove: (p: Planned) => void;
  publish: (items: Planned[]) => void;
  adjust: (p: Planned) => void;
  addRace: (day: string) => void;
};

/** The season phase of a week, from the main race; none without one. */
export function phaseFor(races: Race[], today: string, monday: string): Phase | null {
  const main = mainRace(races);
  return main ? weekPhase(today, main.day, Number(main.km), monday) : null;
}

/** "18 Dec", "Friday, 18 December", … for a "YYYY-MM-DD" day, never shifted by time zones. */
export function dayText(day: string, lang: string, o: Intl.DateTimeFormatOptions): string {
  const one = (x: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(lang === "sr" ? "sr-Latn-RS" : "en-GB", { timeZone: "UTC", ...x }).format(new Date(`${day}T00:00:00Z`));
  // Some Node versions shorten a Serbian month next to a year ("16. nov 2026." for "16. novembar 2026.").
  // On its own the month is always written out.
  const f = (x: Intl.DateTimeFormatOptions) =>
    lang === "sr" && x.month === "long" && x.day && x.year
      ? `${Number(day.slice(8))}. ${one({ month: "long" })} ${day.slice(0, 4)}.`
      : one(x);
  // Weekday and date apart: browsers and Node join them differently ("petak, 18." / "petak 18."),
  // which would make the server's page and the browser's disagree.
  const { weekday, ...date } = o;
  return weekday && Object.keys(date).length ? `${f({ weekday })}, ${f(date)}` : f(o);
}

/** A day's entries in the order a day shows them. */
export const ORDER: Record<Planned["kind"], number> = { workout: 0, note: 1, rest: 2 };
export const byOrder = (a: Planned, b: Planned) => ORDER[a.kind] - ORDER[b.kind];
