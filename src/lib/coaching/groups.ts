// The groups a coach picks workouts from. A tag decides where there is one that says it;
// any other workout is placed by what is in it, so nothing is ever left out.
// Pure, so the screens and `node --test` both read this file.

import { fold, matches } from "./describe.ts";
import { totals, type Step, type Workout } from "./workout.ts";

export const GROUPS = ["long", "medium", "short", "hills", "speed"] as const;
export type Group = (typeof GROUPS)[number];

// In the order they decide: a long run with a tempo in it is still a long run.
// "trail" comes last, because it says where a workout is run more than what it is.
const TAGS: [Group, string[]][] = [
  ["long", ["dužina", "dugo", "long", "long run"]],
  ["hills", ["uzbrdo", "nizbrdo", "brda", "brdo", "uspon", "usponi", "spust", "spustovi", "hill", "hills", "uphill", "downhill"]],
  ["speed", ["fartlek", "tempo", "intervali", "interval", "intervals", "brzina", "speed", "track", "threshold"]],
  ["medium", ["srednje", "medium"]],
  ["short", ["kratko", "short"]],
  ["hills", ["trail"]],
];

const LONG = 100 * 60;
const SHORT = 45 * 60;
/** Shorter efforts are strides, which an easy run often ends with. */
const EFFORT = 60;

export function groupOf(w: Workout): Group {
  const tags = w.tags.map(fold);
  for (const [group, words] of TAGS) if (words.some((word) => tags.includes(fold(word)))) return group;
  const { seconds } = totals(w.items);
  if (seconds >= LONG) return "long";
  const steps: Step[] = w.items.flatMap((i) => (i.type === "repeat" ? i.steps : [i]));
  const hard = steps.filter((s) => s.kind === "run" && (s.rpe?.max ?? 0) >= 6 && totals([s]).seconds >= EFFORT);
  if (hard.some((s) => s.terrain === "up" || s.terrain === "down")) return "hills";
  if (hard.length) return "speed";
  return seconds <= SHORT ? "short" : "medium";
}

/** The workouts a search leaves, by group and from the shortest. Groups with nothing in them are left out. */
export function grouped<W extends Workout>(workouts: W[], query = ""): { group: Group; workouts: W[] }[] {
  const shown = workouts
    .filter((w) => matches(w, query))
    .map((w) => ({ w, group: groupOf(w), seconds: totals(w.items).seconds }))
    .sort((a, b) => a.seconds - b.seconds);
  return GROUPS.map((group) => ({ group, workouts: shown.filter((x) => x.group === group).map((x) => x.w) })).filter((g) => g.workouts.length);
}
