// What a runner says about a workout, and the runs every screen shows. Pure: no database, no React.
import { addDays, type Planned } from "./days.ts";
import { totals, type Item, type Workout } from "./workout.ts";

export type Outcome = "done" | "partly" | "missed";
export type Feeling = 1 | 2 | 3 | 4 | 5;

export type Lap = { seconds: number; km: number | null; climb: number | null; heart: number | null };

/** What only a watch's file knows. All null when the figures were typed. */
export type FromFile = {
  /** When the run started, as an ISO time. Tells one run from another. */
  start: string | null;
  climb: number | null;
  heart: number | null;
  laps: Lap[] | null;
};

/** Null is always "didn't say", never "no" or zero. */
export type Report = {
  outcome: Outcome;
  /** 1 to 10. Always there unless the workout was missed. */
  effort: number | null;
  feeling: Feeling | null;
  /** "" is "no pain". */
  pain: string | null;
  seconds: number | null;
  km: number | null;
  /** Grams an hour. */
  carbs: number | null;
  stomach: boolean | null;
  note: string;
} & FromFile;

export type FeedRun = {
  id: string;
  /** Null for a run nobody planned. */
  plannedId: string | null;
  /** Made up, for a demo runner. */
  demo: boolean;
  athlete: { id: string; name: string };
  day: string;
  workout: Workout;
  plannedSeconds: number;
  outcome: Outcome;
  /** Null when the run was missed. */
  result: {
    seconds: number | null; km: number | null; effort: number; feeling: Feeling | null; carbs: number | null; stomach: boolean | null;
  } & FromFile | null;
  pain: string | null;
  note: string;
};

export const OUTCOMES: Outcome[] = ["done", "partly", "missed"];
export const MAX_NOTE = 2000;
export const MAX_PAIN = 300;
export const MAX_NAME = 80;
export const MAX_LAPS = 500;
const MAX_SECONDS = 72 * 3600;
const TYPED: FromFile = { start: null, climb: null, heart: null, laps: null };

/** Long enough that what the runner ate matters: planned over 90 minutes. */
export const asksFuel = (items: Item[]) => totals(items).seconds > 90 * 60;

const nothing: unique symbol = Symbol("bad");
type Maybe<T> = T | null | typeof nothing;
function number(x: unknown, min: number, max: number, whole = true): Maybe<number> {
  if (x === null || x === undefined) return null;
  return typeof x === "number" && Number.isFinite(x) && x >= min && x <= max && (!whole || Number.isInteger(x)) ? x : nothing;
}
function text(x: unknown, max: number): Maybe<string> {
  if (x === null || x === undefined) return null;
  return typeof x === "string" && x.trim().length <= max ? x.trim() : nothing;
}

function cleanLap(x: unknown): Lap | null {
  if (!x || typeof x !== "object") return null;
  const l = x as Record<string, unknown>;
  const seconds = number(l.seconds, 1, MAX_SECONDS);
  const km = number(l.km, 0, 500, false);
  const climb = number(l.climb, 0, 30000);
  const heart = number(l.heart, 20, 250);
  if (seconds === null || seconds === nothing || km === nothing || climb === nothing || heart === nothing) return null;
  return { seconds, km, climb, heart };
}

/** Without a start there was no file, so climb, heart rate and laps are dropped. Null when unfit. */
function cleanFile(r: Record<string, unknown>): FromFile | null {
  if (r.start === null || r.start === undefined) return TYPED;
  const at = typeof r.start === "string" ? Date.parse(r.start) : NaN;
  if (!(at > Date.UTC(2000, 0, 1) && at < Date.now() + 86_400_000)) return null;
  const climb = number(r.climb, 0, 30000);
  const heart = number(r.heart, 20, 250);
  const laps = r.laps ?? null;
  if (climb === nothing || heart === nothing || (laps !== null && (!Array.isArray(laps) || laps.length > MAX_LAPS))) return null;
  const clean = laps && (laps as unknown[]).map(cleanLap);
  if (clean?.some((l) => !l)) return null;
  return { start: new Date(at).toISOString(), climb, heart, laps: clean && clean.length > 1 ? (clean as Lap[]) : null };
}

/** A report fit to save, or null. A missed workout keeps only its note. */
export function cleanReport(x: unknown): Report | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const outcome = OUTCOMES.find((o) => o === r.outcome);
  const note = text(r.note, MAX_NOTE);
  if (!outcome || note === nothing) return null;
  if (outcome === "missed")
    return { outcome, effort: null, feeling: null, pain: null, seconds: null, km: null, carbs: null, stomach: null, note: note ?? "", ...TYPED };
  const effort = number(r.effort, 1, 10);
  const feeling = number(r.feeling, 1, 5);
  const pain = text(r.pain, MAX_PAIN);
  const seconds = number(r.seconds, 1, MAX_SECONDS);
  const km = number(r.km, 0.01, 500, false);
  const carbs = number(r.carbs, 0, 200);
  const stomach = r.stomach ?? null;
  if (effort === null || effort === nothing || feeling === nothing || pain === nothing || seconds === nothing || km === nothing || carbs === nothing) return null;
  if (stomach !== null && typeof stomach !== "boolean") return null;
  const file = cleanFile(r);
  if (!file) return null;
  return { outcome, effort, feeling: feeling as Feeling | null, pain, seconds, km, carbs, stomach, note: note ?? "", ...file };
}

/** What was reported, to change it. */
export const reportOf = (run: FeedRun): Report => ({
  outcome: run.outcome,
  effort: run.result?.effort ?? null,
  feeling: run.result?.feeling ?? null,
  pain: run.pain,
  seconds: run.result?.seconds ?? null,
  km: run.result?.km ?? null,
  carbs: run.result?.carbs ?? null,
  stomach: run.result?.stomach ?? null,
  note: run.note,
  start: run.result?.start ?? null,
  climb: run.result?.climb ?? null,
  heart: run.result?.heart ?? null,
  laps: run.result?.laps ?? null,
});

/** The workout a run from a file most likely was: the closest planned duration. */
export function bestMatch(planned: Planned[], seconds: number): Planned | null {
  const off = (p: Planned) => Math.abs(totals(p.workout?.items ?? []).seconds - seconds);
  return planned.filter((p) => p.kind === "workout").reduce<Planned | null>((best, p) => (!best || off(p) < off(best) ? p : best), null);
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
