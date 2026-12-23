// Made-up finished runs for demo runners, until real ones arrive by file or from Garmin.
// Each comes from a workout in the runner's own plan and is the same every time. Nothing is
// stored, and only runners marked as demo may get them.
// What the runners write is data, like a real runner's, so it is in Serbian only.
import { addDays, type Planned } from "./days.ts";
import { totals, type Item, type Workout } from "./workout.ts";

export type FeedRun = {
  id: string;
  athlete: { id: string; name: string };
  day: string;
  workout: Workout;
  plannedSeconds: number;
  outcome: "done" | "partly" | "missed";
  /** Null when the run was missed. */
  result: { seconds: number; km: number; climb: number; heart: number; effort: number; feeling: 1 | 2 | 3 | 4 | 5 } | null;
  pain: string;
  note: string;
};

const DAYS = 14;
const NOTES = {
  easy: ["Lagano od početka do kraja, noge sveže.", "Kratko i prijatno, taman za radni dan.", ""],
  up: ["Poslednji uspon isto kao prvi!", "Teško, ali bez hodanja.", "Vetar na vrhu, ostalo super."],
  flat: ["Tempo stabilan celim putem.", "Poslednjih pet minuta baš teško.", ""],
  long: ["Odlična staza, malo blata na spustu.", "Jelo na svakih 40 minuta, stomak bez problema.", "Zadnji sat na snagu volje."],
  partly: ["Kraći krug, posao se otegao.", "Kraće od plana, noge teške od juče."],
  missed: ["Prehlada, danas odmor.", "Porodične obaveze, prebacujem za sledeću nedelju."],
};

/** A steady number from 0 to 1 for a workout (runner and day, so every coach sees the same) and what it decides. */
function chance(run: string, what: string): number {
  let h = 2166136261;
  for (const ch of run + what) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

const steps = (items: Item[]) => items.flatMap((i) => (i.type === "repeat" ? i.steps : [i]));

function typeOf(w: Workout): "easy" | "up" | "flat" | "long" {
  const all = steps(w.items);
  if (all.some((s) => s.terrain === "up")) return "up";
  if (totals(w.items).seconds >= 75 * 60) return "long";
  return all.some((s) => s.terrain === "flat" && (s.rpe?.max ?? 0) >= 6 && s.kind === "run" && s.length.by === "time" && s.length.seconds >= 300) ? "flat" : "easy";
}

const CLIMB_PER_KM = { easy: 12, flat: 3, up: 48, long: 34 };
const EFFORT = { easy: 3, flat: 6, up: 7, long: 5 };

/** The last two weeks of a demo runner, before today, newest first. */
export function demoRuns(athlete: { id: string; name: string; injuries: string; hours?: string | null }, plan: Planned[], today: string): FeedRun[] {
  const from = addDays(today, -DAYS);
  const past = plan.filter((p) => p.kind === "workout" && p.workout && p.status === "published" && p.day >= from && p.day < today);
  // The runner with the least time missed their latest run, so there is always one to see.
  const missed = athlete.hours === "0-4" ? past.map((p) => p.day).sort().at(-1) : null;
  return past
    .map((p): FeedRun => {
      const workout = p.workout!;
      const kind = typeOf(workout);
      const at = (what: string) => chance(athlete.name + p.day, what);
      const luck = at("outcome");
      const outcome = p.day === missed || luck < 0.04 ? "missed" : luck < 0.2 ? "partly" : "done";
      const { seconds: plannedSeconds, climb: plannedClimb } = totals(workout.items);
      const words = NOTES[outcome === "done" ? kind : outcome];
      const seconds = Math.round(plannedSeconds * (outcome === "partly" ? 0.6 + at("time") * 0.15 : 0.97 + at("time") * 0.08));
      const km = seconds / ({ easy: 385, flat: 340, up: 500, long: 440 }[kind] + at("pace") * 40);
      return {
        id: p.id, athlete: { id: athlete.id, name: athlete.name }, day: p.day, workout, plannedSeconds, outcome,
        result: outcome === "missed" ? null : {
          seconds, km: Math.round(km * 10) / 10, 
          // A workout set by its climb is done when the climb is, plus a little on the way there.
          climb: Math.round((plannedClimb ? plannedClimb * (seconds / plannedSeconds) + 10 + at("climb") * 40 : km * CLIMB_PER_KM[kind] * (0.8 + at("climb") * 0.4)) / 10) * 10,
          heart: Math.round(128 + EFFORT[kind] * 5 + at("heart") * 8), effort: EFFORT[kind] + (at("effort") > 0.6 ? 1 : 0),
          feeling: outcome === "partly" ? 2 : at("feeling") > 0.6 ? 5 : at("feeling") > 0.2 ? 4 : 3,
        },
        // Someone with an injury feels it on some long runs, so the coach sees one worth answering.
        pain: athlete.injuries && kind === "long" && outcome !== "missed" ? "Koleno, blago na spustu" : "",
        note: words[Math.floor(at("note") * words.length)],
      };
    })
    .sort((a, b) => b.day.localeCompare(a.day));
}

/** Everyone's runs in one feed, newest first. */
export const mergeRuns = (all: FeedRun[][]): FeedRun[] =>
  all.flat().sort((a, b) => b.day.localeCompare(a.day) || a.athlete.name.localeCompare(b.athlete.name));

/** Runners with pain or a missed run in the last week, one line each, pain first. */
export function needsAttention(runs: FeedRun[], today: string): FeedRun[] {
  const from = addDays(today, -7);
  const recent = runs.filter((r) => r.day >= from && (r.pain || r.outcome === "missed")).sort((a, b) => Number(!!b.pain) - Number(!!a.pain));
  return recent.filter((r, i) => recent.findIndex((x) => x.athlete.id === r.athlete.id) === i);
}
