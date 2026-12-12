// The leg strength tool (/tools/leg-strength): Željko Radović's 20-minute session,
// how often to do it in each part of the season, and the rules for the runner's log.
// Pure functions with no runtime imports, so the page, the API and `node --test`
// all read this file. The season maths comes in as a `Planner` (trail-tools.ts).

export type ExerciseId = "stepup" | "stepdown" | "rdl" | "calf" | "balance";
export type Version = "full" | "short";
export type Item = {
  id: ExerciseId | "warmup";
  sets: number;
  reps: number;
  unit: "reps" | "repsPerLeg" | "secondsPerSide" | "minutes";
  downSeconds?: number;
  weighted: boolean;
};

/** Exercises that take a weight in the log. */
export const WEIGHTED: ExerciseId[] = ["stepup", "stepdown", "rdl", "calf"];
const ALL_IDS: ExerciseId[] = [...WEIGHTED, "balance"];

/** The session. Full: 3 sets (2 in peak weeks). Short: step-downs and calf raises, always 2 sets. */
export function sessionFor(version: Version, sets: 2 | 3): Item[] {
  const stepdown: Item = { id: "stepdown", sets, reps: 6, unit: "repsPerLeg", downSeconds: 3, weighted: true };
  const calf: Item = { id: "calf", sets, reps: 10, unit: "repsPerLeg", weighted: true };
  if (version === "short") return [{ ...stepdown, sets: 2 }, { ...calf, sets: 2 }];
  return [
    { id: "warmup", sets: 1, reps: 2, unit: "minutes", weighted: false },
    { id: "stepup", sets, reps: 6, unit: "repsPerLeg", weighted: true },
    stepdown,
    { id: "rdl", sets, reps: 8, unit: "reps", weighted: true },
    calf,
    { id: "balance", sets: 1, reps: 30, unit: "secondsPerSide", weighted: false },
  ];
}

// ---------- Season ----------

export type Phase = "base" | "build" | "peak" | "taper" | "race" | "recover";
export type Block = { phase: Phase; start: string; end: string; weeks: number };
/** `date` is the first day; `end` the last day of a multi-day race (defaults to `date`). */
export type SeasonRace = { id: string; date: string; end?: string; km: number };
export type Planner = (today: string, raceDate: string, km: number) => { blocks: Block[]; recoverWeeks: number };
export type Season = { race: SeasonRace | null; phase: Phase | null; daysToRace: number | null; daysSinceRace: number | null };

const DAY = 86_400_000;
function parse(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function days(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / DAY);
}

const NO_SEASON: Season = { race: null, phase: null, daysToRace: null, daysSinceRace: null };

/**
 * The race that sets the season: one still inside its recovery weeks comes
 * first, so the runner rests after a race; otherwise the next one.
 */
export function seasonFor(today: string, races: SeasonRace[], plan: Planner): Season {
  const usable = races.filter((r) => r.km > 0);
  const endOf = (r: SeasonRace) => r.end ?? r.date;
  const recovering = usable
    .filter((r) => {
      const since = days(endOf(r), today);
      return since > 0 && since <= plan(today, r.date, r.km).recoverWeeks * 7;
    })
    .sort((a, b) => endOf(b).localeCompare(endOf(a)))[0];
  if (recovering) {
    return { race: recovering, phase: "recover", daysToRace: null, daysSinceRace: days(endOf(recovering), today) };
  }
  // Still running counts as race week: a multi-day race that started yesterday is not over.
  const next = usable.filter((r) => endOf(r) >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return NO_SEASON;
  const daysToRace = Math.max(0, days(today, next.date));
  let phase: Phase = "base";
  if (daysToRace <= 6) phase = "race";
  else {
    const block = plan(today, next.date, next.km).blocks.find((b) => b.start <= today && today <= b.end);
    if (block) phase = block.phase;
  }
  return { race: next, phase, daysToRace, daysSinceRace: null };
}

/** A race the runner typed in (not in the calendar): a real date and 1–400 km. Null otherwise. */
export function ownRace(x: unknown): SeasonRace | null {
  if (!x || typeof x !== "object") return null;
  const { date, km } = x as { date?: unknown; km?: unknown };
  if (typeof date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(date) || iso(parse(date)) !== date) return null;
  if (typeof km !== "number" || !Number.isFinite(km) || km < 1 || km > 400) return null;
  return { id: "own", date, km };
}

export type Advice = { target: number; extra: number; version: Version; sets: 2 | 3; raceWeek: boolean; rest: boolean };

/** Sessions a week and which version, from Željko's advice for each part of the season. */
export function adviceFor(season: Season): Advice {
  const a = (target: number, extra: number, version: Version, sets: 2 | 3, more: Partial<Advice> = {}): Advice =>
    ({ target, extra, version, sets, raceWeek: false, rest: false, ...more });
  switch (season.phase) {
    case "build":
      return a(2, 0, "full", 3);
    case "peak":
      return a(2, 0, "full", 2);
    case "taper":
      return a(1, 0, "short", 2);
    case "race":
      return a(0, 0, "short", 2, { raceWeek: true });
    case "recover":
      return (season.daysSinceRace ?? 0) <= 7 ? a(0, 0, "short", 2, { rest: true }) : a(1, 0, "short", 2);
    default:
      return a(2, 1, "full", 3);
  }
}

// ---------- Log ----------

export type LoggedSession = {
  date: string;
  version: Version;
  sets: 2 | 3;
  weights: Partial<Record<ExerciseId, number>>;
  clean: ExerciseId[];
};
export type StrengthLog = { weights: Partial<Record<ExerciseId, number>>; sessions: LoggedSession[] };

export const EMPTY_LOG: StrengthLog = { weights: {}, sessions: [] };
export const MAX_SESSIONS = 200;

/** The Monday of the week `date` falls in. */
export function weekStart(date: string): string {
  const d = parse(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

export function sessionsThisWeek(log: StrengthLog, today: string): number {
  const monday = weekStart(today);
  return log.sessions.filter((s) => weekStart(s.date) === monday).length;
}

function included(s: LoggedSession, id: ExerciseId): boolean {
  return sessionFor(s.version, s.sets).some((i) => i.id === id);
}

/** True when the last two sessions that had this exercise were both clean. */
export function addWeightHint(log: StrengthLog, id: ExerciseId): boolean {
  const withIt = log.sessions.filter((s) => included(s, id)).slice(-2);
  return withIt.length === 2 && withIt.every((s) => s.clean.includes(id));
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function cleanWeights(x: unknown): Partial<Record<ExerciseId, number>> | null {
  if (!isRecord(x)) return null;
  const out: Partial<Record<ExerciseId, number>> = {};
  for (const id of WEIGHTED) {
    const v = x[id];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 300) out[id] = v;
  }
  return out;
}

/** The stored log with one more session: the server appends, so two devices never overwrite each other. Null if the session is bad. */
export function appendSession(log: StrengthLog, session: unknown): StrengthLog | null {
  const one = sanitizeLog({ weights: {}, sessions: [session] });
  if (!one || one.sessions.length !== 1) return null;
  const s = one.sessions[0];
  return sanitizeLog({ weights: { ...log.weights, ...s.weights }, sessions: [...log.sessions, s] });
}

/** The log as the API stores it: unknown keys, bad values and extra sessions dropped. Null if the shape is wrong. */
export function sanitizeLog(x: unknown): StrengthLog | null {
  if (!isRecord(x) || !Array.isArray(x.sessions)) return null;
  const weights = cleanWeights(x.weights);
  if (!weights) return null;
  const sessions: LoggedSession[] = [];
  for (const s of x.sessions) {
    if (!isRecord(s)) continue;
    if (typeof s.date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(s.date)) continue;
    if (s.version !== "full" && s.version !== "short") continue;
    if (s.sets !== 2 && s.sets !== 3) continue;
    const w = cleanWeights(s.weights) ?? {};
    const clean = Array.isArray(s.clean) ? ALL_IDS.filter((id) => (s.clean as unknown[]).includes(id)) : [];
    sessions.push({ date: s.date, version: s.version, sets: s.sets, weights: w, clean });
  }
  sessions.sort((a, b) => a.date.localeCompare(b.date));
  return { weights, sessions: sessions.slice(-MAX_SESSIONS) };
}
