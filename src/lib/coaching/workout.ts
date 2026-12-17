// The coaching workout format: what a step is, what a workout adds up to, and
// how a typed draft becomes a workout. Pure functions with no runtime imports,
// so the screens, the API and `node --test` all read this file.

export type StepKind = "warmup" | "run" | "recovery" | "rest" | "cooldown";
export type Terrain = "any" | "flat" | "up" | "down";
export type Range = { min: number; max: number };
/** Time in seconds; distance and climb in metres. "lap" = until the lap button, `seconds` is the estimate. */
export type Length =
  | { by: "time"; seconds: number; approx?: boolean }
  | { by: "distance"; meters: number; estSeconds?: number }
  | { by: "climb"; meters: number; estSeconds?: number }
  | { by: "lap"; seconds: number };
export type Step = {
  type: "step";
  kind: StepKind;
  length: Length;
  rpe?: Range;
  /** Effort rises from rpe.min to rpe.max during the step. */
  build?: boolean;
  /** Seconds per km. */
  pace?: Range;
  hr?: Range;
  terrain: Terrain;
  note?: string;
};
export type Repeat = { type: "repeat"; times: number; steps: Step[] };
export type Item = Step | Repeat;
export type Workout = { name: string; notes: string; tags: string[]; items: Item[] };

/** What the language model returns. Steps sharing a non-zero `group`, one after another, form a repeat. */
export type DraftStep = {
  kind: StepKind;
  by: Length["by"];
  /** Seconds or metres. */
  value: number;
  est_seconds: number | null;
  approx: boolean;
  /** Our code may stretch or shorten it to reach the total. */
  flexible: boolean;
  /** Part of the total, e.g. 0.667 for "prve 2/3". */
  share: number | null;
  rpe_min: number | null;
  rpe_max: number | null;
  build: boolean;
  pace_min: number | null;
  pace_max: number | null;
  hr_min: number | null;
  hr_max: number | null;
  terrain: Terrain;
  note: string;
  group: number;
  times: number;
};
export type Draft = {
  status: "workout" | "unclear";
  question: string;
  name: string;
  notes: string;
  tags: string[];
  total_seconds: number | null;
  steps: DraftStep[];
  assumptions: string[];
};
export type Warning = "total-too-short" | "nothing-to-stretch";

export const STEP_KINDS: StepKind[] = ["warmup", "run", "recovery", "rest", "cooldown"];
export const TERRAINS: Terrain[] = ["any", "flat", "up", "down"];
export const LIMITS = {
  name: 80, notes: 1000, note: 200, tags: 8, tag: 24, items: 40, repeatSteps: 20,
  times: [2, 50], seconds: [5, 86_400], meters: [10, 200_000], climb: [5, 10_000],
  rpe: [1, 10], pace: [120, 1800], hr: [40, 230],
} as const;

// ---------- Validation ----------

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const inside = (n: number, [lo, hi]: readonly [number, number]) => n >= lo && n <= hi;

/** A whole number inside the limits, or null. */
function whole(x: unknown, limits: readonly [number, number]): number | null {
  if (typeof x !== "number" || !Number.isFinite(x)) return null;
  const n = Math.round(x);
  return inside(n, limits) ? n : null;
}

/** A trimmed string no longer than `max`, or null. Missing counts as empty. */
function text(x: unknown, max: number): string | null {
  if (x === undefined || x === null) return "";
  if (typeof x !== "string") return null;
  const s = x.trim();
  return s.length <= max ? s : null;
}

/** undefined when there is no range, null when it is wrong. */
function range(x: unknown, limits: readonly [number, number], step = 1): Range | undefined | null {
  if (x === undefined || x === null) return undefined;
  if (!isObj(x) || typeof x.min !== "number" || typeof x.max !== "number") return null;
  const round = (n: number) => Math.round(n / step) * step;
  const [min, max] = [round(x.min), round(x.max)].sort((a, b) => a - b);
  return inside(min, limits) && inside(max, limits) ? { min, max } : null;
}

function sanitizeLength(x: unknown): Length | null {
  if (!isObj(x)) return null;
  if (x.by === "time" || x.by === "lap") {
    const seconds = whole(x.seconds, LIMITS.seconds);
    if (seconds === null) return null;
    if (x.by === "lap") return { by: "lap", seconds };
    return x.approx === true ? { by: "time", seconds, approx: true } : { by: "time", seconds };
  }
  if (x.by !== "distance" && x.by !== "climb") return null;
  const meters = whole(x.meters, x.by === "climb" ? LIMITS.climb : LIMITS.meters);
  if (meters === null) return null;
  if (x.estSeconds === undefined || x.estSeconds === null) return { by: x.by, meters };
  const estSeconds = whole(x.estSeconds, LIMITS.seconds);
  return estSeconds === null ? null : { by: x.by, meters, estSeconds };
}

function sanitizeStep(x: unknown): Step | null {
  if (!isObj(x) || x.type !== "step") return null;
  const kind = STEP_KINDS.find((k) => k === x.kind);
  const terrain = TERRAINS.find((k) => k === (x.terrain ?? "any"));
  const length = sanitizeLength(x.length);
  const rpe = range(x.rpe, LIMITS.rpe, 0.5);
  const pace = range(x.pace, LIMITS.pace);
  const hr = range(x.hr, LIMITS.hr);
  const note = text(x.note, LIMITS.note);
  if (!kind || !terrain || !length || rpe === null || pace === null || hr === null || note === null) return null;
  return {
    type: "step",
    kind,
    length,
    ...(rpe && { rpe }),
    ...(x.build === true && rpe && rpe.min < rpe.max && { build: true }),
    ...(pace && { pace }),
    ...(hr && { hr }),
    terrain,
    ...(note && { note }),
  };
}

function sanitizeItem(x: unknown): Item | null {
  if (!isObj(x) || x.type !== "repeat") return sanitizeStep(x);
  const times = whole(x.times, LIMITS.times);
  if (times === null || !Array.isArray(x.steps) || !x.steps.length || x.steps.length > LIMITS.repeatSteps) return null;
  const steps = x.steps.map(sanitizeStep);
  return steps.every((s) => s !== null) ? { type: "repeat", times, steps } : null;
}

/** A clean workout, or null when anything in it can't be right. */
export function sanitizeWorkout(input: unknown): Workout | null {
  if (!isObj(input)) return null;
  const name = text(input.name, LIMITS.name);
  const notes = text(input.notes, LIMITS.notes);
  const rawTags = input.tags ?? [];
  if (!name || notes === null || !Array.isArray(rawTags) || rawTags.length > LIMITS.tags) return null;
  const tags = rawTags.map((t) => text(t, LIMITS.tag));
  if (!tags.every((t) => t !== null)) return null;
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > LIMITS.items) return null;
  const items = input.items.map(sanitizeItem);
  if (!items.every((i) => i !== null)) return null;
  return { name, notes, tags: [...new Set(tags.filter(Boolean))], items };
}

// ---------- Sums ----------

/** How long a step takes, or null when nobody can say. */
function stepSeconds(step: Step): number | null {
  const l = step.length;
  if (l.by === "time" || l.by === "lap") return l.seconds;
  if (l.estSeconds !== undefined) return l.estSeconds;
  if (l.by === "distance" && step.pace) return Math.round((l.meters / 1000) * ((step.pace.min + step.pace.max) / 2));
  return null;
}

/** What the workout adds up to. `unknown` counts the steps (repeats included) whose time nobody can say. */
export function totals(items: Item[]): { seconds: number; approx: boolean; meters: number; climb: number; unknown: number } {
  const sum = { seconds: 0, approx: false, meters: 0, climb: 0, unknown: 0 };
  for (const item of items) {
    const times = item.type === "repeat" ? item.times : 1;
    for (const step of item.type === "repeat" ? item.steps : [item]) {
      const seconds = stepSeconds(step);
      if (seconds === null) sum.unknown += times;
      else {
        sum.seconds += seconds * times;
        if (step.length.by !== "time" || step.length.approx) sum.approx = true;
      }
      if (step.length.by === "distance") sum.meters += step.length.meters * times;
      if (step.length.by === "climb") sum.climb += step.length.meters * times;
    }
  }
  return sum;
}

// ---------- From a typed draft ----------

/** Stretched steps land on round numbers, and never get shorter than this. */
const ROUND = 10;
const SHORTEST = 60;

function pair(min: number | null, max: number | null): Range | undefined {
  if (min === null && max === null) return undefined;
  return { min: (min ?? max)!, max: (max ?? min)! };
}

function draftStep(d: DraftStep): Step {
  const length: Length =
    d.by === "time" ? { by: "time", seconds: d.value, approx: d.approx }
    : d.by === "lap" ? { by: "lap", seconds: d.value }
    : { by: d.by, meters: d.value, estSeconds: d.est_seconds ?? undefined };
  return {
    type: "step", kind: d.kind, length, terrain: d.terrain, note: d.note, build: d.build,
    rpe: pair(d.rpe_min, d.rpe_max), pace: pair(d.pace_min, d.pace_max), hr: pair(d.hr_min, d.hr_max),
  };
}

const repeated = (s: DraftStep) => !!s.group || s.times > 1;

function groupSteps(steps: DraftStep[]): Item[] {
  const items: Item[] = [];
  for (let i = 0; i < steps.length; ) {
    const { group, times } = steps[i];
    let end = i + 1;
    if (group) while (end < steps.length && steps[end].group === group) end++;
    const run = steps.slice(i, end).map(draftStep);
    if (times > 1) items.push({ type: "repeat", times, steps: run });
    else items.push(...run);
    i = end;
  }
  return items;
}

/** Shares the total out over the flexible steps. Returns the same steps and a warning when it can't. */
function fit(steps: DraftStep[], total: number): { steps: DraftStep[]; warning?: Warning } {
  const stretchable = (s: DraftStep) => s.flexible && s.by === "time" && !repeated(s);
  const all = totals(groupSteps(steps));
  if (!all.unknown && all.seconds === total) return { steps };
  const flexible = steps.filter(stretchable);
  const fixed = totals(groupSteps(steps.filter((s) => !stretchable(s))));
  if (!flexible.length || fixed.unknown) return { steps, warning: "nothing-to-stretch" };

  let left = total - fixed.seconds;
  let weights = flexible.reduce((n, s) => n + Math.max(s.value, 1), 0);
  const lengths = flexible.map((s, i) => {
    const weight = Math.max(s.value, 1);
    const seconds = i === flexible.length - 1 ? left : Math.round((left * weight) / weights / ROUND) * ROUND;
    left -= seconds;
    weights -= weight;
    return seconds;
  });
  if (lengths.some((s) => s < SHORTEST)) {
    // A stretchable step may come without a length of its own; it still needs one.
    return { steps: steps.map((s) => (stretchable(s) && s.value <= 0 ? { ...s, value: SHORTEST } : s)), warning: "total-too-short" };
  }
  return { steps: steps.map((s) => (stretchable(s) ? { ...s, value: lengths.shift()! } : s)) };
}

/** Turns the model's draft into a workout. The sums happen here, never in the model. */
export function fromDraft(draft: Draft): { workout: Workout | null; warnings: Warning[] } {
  if (draft.status !== "workout") return { workout: null, warnings: [] };
  const total = draft.total_seconds;
  let steps = draft.steps;
  const warnings: Warning[] = [];
  if (total) {
    steps = steps.map((s) =>
      s.share && s.by === "time" && !repeated(s) ? { ...s, value: Math.round((total * s.share) / ROUND) * ROUND, flexible: false } : s,
    );
    const fitted = fit(steps, total);
    steps = fitted.steps;
    if (fitted.warning) warnings.push(fitted.warning);
  }
  return { workout: sanitizeWorkout({ ...draft, items: groupSteps(steps) }), warnings };
}

// ---------- Showing ----------

type Level = 0 | 1 | 2 | 3 | 4 | 5;
const LEVEL: Record<StepKind, Level> = { rest: 0, recovery: 1, warmup: 2, cooldown: 2, run: 3 };

/** The workout as bars: how long and how hard each step is, with repeats written out. */
export function bars(items: Item[]): { kind: StepKind; seconds: number; level: Level; build: boolean }[] {
  return items.flatMap((item) => {
    const steps = (item.type === "repeat" ? item.steps : [item]).map((s) => ({
      kind: s.kind,
      seconds: stepSeconds(s) ?? 60,
      level: s.rpe ? (Math.ceil((s.rpe.min + s.rpe.max) / 4) as Level) : LEVEL[s.kind],
      build: !!s.build,
    }));
    return item.type === "repeat" ? Array.from({ length: item.times }, () => steps).flat() : steps;
  });
}

/** 1800 → "30:00", 4140 → "1:09:00". */
export function clock(seconds: number): string {
  const s = Math.round(seconds);
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
