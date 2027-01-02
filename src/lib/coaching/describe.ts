// Workouts in words, and searching them. The words come from the dictionaries
// (t.coaching.words), so this file stays free of runtime imports and of any
// one language.

import type { Item, Range, Step, StepKind, Terrain, Workout } from "./workout";

export type Words = {
  decimal: string;
  /** With {time}. */
  lap: string;
  /** With {n}. */
  climb: string;
  kind: Record<StepKind, string>;
  terrain: Record<Terrain, string>;
};

const two = (n: number) => String(n).padStart(2, "0");
const number = (n: number, w: Words) => String(n).replace(".", w.decimal);
const pace = (n: number) => `${Math.floor(n / 60)}:${two(n % 60)}`;

/** 20 → "20 s", 300 → "5 min", 5400 → "1:30 h". */
function timeText(s: number): string {
  const [h, m, rest] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  if (s < 60) return `${s} s`;
  if (s < 3600) return rest ? `${m}:${two(rest)} min` : `${m} min`;
  if (rest) return `${h}:${two(m)}:${two(rest)}`;
  return m ? `${h}:${two(m)} h` : `${h} h`;
}

/** How long a step is: "~40 min", "1,5 km", "150 m uspona". */
export function lengthText({ length: l }: Step, w: Words): string {
  if (l.by === "time") return `${l.approx ? "~" : ""}${timeText(l.seconds)}`;
  if (l.by === "lap") return w.lap.replace("{time}", timeText(l.seconds));
  if (l.by === "climb") return w.climb.replace("{n}", String(l.meters));
  return l.meters < 1000 ? `${l.meters} m` : `${number(l.meters / 1000, w)} km`;
}

/** What to aim for: "RPE 6 · 5:20–5:40 /km · uzbrdo". Empty when the step has no target. */
export function targetText(step: Step, w: Words): string {
  const range = (r: Range, say: (n: number) => string, join = "–") => (r.min === r.max ? say(r.min) : `${say(r.min)}${join}${say(r.max)}`);
  return [
    step.rpe && `RPE ${range(step.rpe, (n) => number(n, w), step.build ? " → " : "–")}`,
    step.pace && `${range(step.pace, pace)} /km`,
    step.hr && `${range(step.hr, String)} bpm`,
    w.terrain[step.terrain],
  ].filter(Boolean).join(" · ");
}

/** The whole workout in a line: "40 min, 3 × (5 min + 3 min), 5 min". */
export function lineText(items: Item[], w: Words): string {
  return items
    .map((i) => (i.type === "repeat" ? `${i.times} × (${i.steps.map((s) => lengthText(s, w)).join(" + ")})` : lengthText(i, w)))
    .join(", ");
}

/** Lower case without accents; "hlađenje", "hladjenje" and "hladenje" come out the same. */
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ|dj/g, "d");

/** True when every word of the search is somewhere in the name, notes or tags. */
export function matches(w: Workout, query: string): boolean {
  const text = fold([w.name, w.notes, ...w.tags].join(" "));
  return fold(query).split(/\s+/).every((word) => text.includes(word));
}
