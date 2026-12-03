// Race-day fuel plan: carbs, fluid and sodium per hour, with a late-race taper.
// Ported from the Trail Station calculator (calc/onceui/app/calc.cjs); the maths
// and the numbers are the same, tests/fuel.test.mjs holds them to its fixture.
// On top of it, the race page estimates time on feet from distance and climb,
// and guesses conditions from the race month.
// Pure functions, no imports: the page, the tests and Node all read this file.

export type Conditions = "cool" | "moderate" | "hot";
export type Phase = "mix" | "food" | "liquid";
export type Tolerance = 60 | 75 | 90;
export type Level = "fast" | "steady" | "relaxed";

export type FuelInput = {
  /** Hours on feet. */
  dur: number;
  wtKg: number;
  cond: Conditions;
  /** Gut tolerance, g of carbs per hour. */
  tol: number;
  /** Measured sweat rate in ml/h; replaces the fluid estimate. */
  sweat: number | null;
};

export type Rates = { carbHr: number; fluidHr: number; saltHr: number; saltConc: number };

export type Block = {
  n: number;
  partial: boolean;
  span: number;
  factor: number;
  carb: number;
  fluid: number;
  salt: number;
  phase: Phase;
};

export type Totals = { carb: number; fluid: number; salt: number; kcal: number };

// Base rates per condition (for a ~70 kg athlete)
export const COND: Record<Conditions, { fluid: number; sodium: number }> = {
  cool: { fluid: 450, sodium: 400 },
  moderate: { fluid: 600, sodium: 600 },
  hot: { fluid: 800, sodium: 850 },
};

export const GEL_G = 24; // avg carbs per gel
export const BOTTLE_ML = 500; // soft flask

// Hold the full hourly carb target through the first two thirds of the race,
// then ramp down linearly to `floor` of it by the finish: GI tolerance falls
// off as the hours pile up. Fluid and sodium do not taper.
export const TAPER = { minDur: 5, start: 2 / 3, floor: 0.65 };

export const DUR_MIN = 1;
export const DUR_MAX = 30;
export const WT_MIN = 40;
export const WT_MAX = 120;

const round = (n: number, step: number) => Math.round(n / step) * step;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** 6.5 → "6:30". */
export function fmtTime(h: number): string {
  let whole = Math.floor(h);
  let mins = Math.round((h - whole) * 60);
  if (mins === 60) {
    whole += 1;
    mins = 0;
  }
  return whole + ":" + (mins < 10 ? "0" + mins : mins);
}

export function taperStart(dur: number): number {
  return dur < TAPER.minDur ? Infinity : dur * TAPER.start;
}

export function isTapered(dur: number): boolean {
  return taperStart(dur) !== Infinity;
}

/** Share of the early-race carb target still on the table at hour t. */
function carbFactor(dur: number, t: number): number {
  const s = taperStart(dur);
  if (t <= s) return 1;
  const p = Math.min(1, (t - s) / (dur - s));
  return 1 - (1 - TAPER.floor) * p;
}

function phaseAt(dur: number, t: number): Phase {
  const s = taperStart(dur);
  if (t <= s) return "mix";
  return t <= s + (dur - s) / 2 ? "food" : "liquid";
}

export function compute(input: FuelInput): Rates {
  const wf = 0.7 + 0.3 * (input.wtKg / 70); // dampened weight scaling
  const carbHr = input.tol; // gut-transporter limited, not weight-scaled
  const base = COND[input.cond];
  const fluidHr = input.sweat ? input.sweat : round(base.fluid * wf, 25);
  const saltHr = round(base.sodium * wf, 50);
  return {
    carbHr,
    fluidHr,
    saltHr,
    saltConc: fluidHr > 0 ? Math.round(saltHr / (fluidHr / 1000)) : 0,
  };
}

/** Per-hour blocks; a trailing partial hour scales every amount to its span. */
export function buildBlocks(input: FuelInput, r: Rates): Block[] {
  const dur = input.dur;
  const full = Math.floor(dur);
  const frac = +(dur - full).toFixed(2);
  const count = full + (frac > 0 ? 1 : 0);
  const out: Block[] = [];
  for (let i = 1; i <= count; i++) {
    const partial = i > full;
    const span = partial ? frac : 1;
    const mid = i - 1 + span / 2;
    const factor = carbFactor(dur, mid);
    out.push({
      n: i,
      partial,
      span,
      factor,
      carb: Math.round(r.carbHr * span * factor),
      fluid: Math.round(r.fluidHr * span),
      salt: Math.round(r.saltHr * span),
      phase: phaseAt(dur, mid),
    });
  }
  return out;
}

/** Summed from the blocks, so the totals always match the table. */
export function sumBlocks(blocks: Block[]): Totals {
  const t = { carb: 0, fluid: 0, salt: 0, kcal: 0 };
  for (const b of blocks) {
    t.carb += b.carb;
    t.fluid += b.fluid;
    t.salt += b.salt;
  }
  t.kcal = t.carb * 4;
  return t;
}

/** The final block's carbs as an hourly rate, matching the last table row. */
export function lastHourRate(blocks: Block[]): number {
  const b = blocks[blocks.length - 1];
  return Math.round(b.carb / b.span);
}

export function plan(input: FuelInput) {
  const rates = compute(input);
  const blocks = buildBlocks(input, rates);
  return { rates, blocks, totals: sumBlocks(blocks) };
}

// ---------- From the race ----------

/**
 * Minutes per "effort km" (a km on the flat, or 100 m of climb) for a 10 effort-km
 * run. Longer races slow every level down by Riegel's exponent.
 */
export const LEVEL_PACE: Record<Level, number> = { fast: 5, steady: 6.5, relaxed: 8.5 };
const RIEGEL = 1.06;

export function effortKm(km: number, gainM: number): number {
  return km + gainM / 100;
}

/** Estimated hours on feet, rounded to a quarter hour and kept in the planner's range. */
export function estimateHours(km: number, gainM: number, level: Level): number {
  const ekm = effortKm(km, gainM);
  if (ekm <= 0) return DUR_MIN;
  const minutes = LEVEL_PACE[level] * 10 * Math.pow(ekm / 10, RIEGEL);
  return clamp(Math.round(minutes / 15) / 4, DUR_MIN, DUR_MAX);
}

/**
 * Typical race-day conditions from the month, for Serbia and its neighbours:
 * cool from October to April, hot in June to August, moderate between. A course
 * that tops out above 1,600 m runs a step cooler.
 */
export function conditionsFor(dateIso: string, maxAltitudeM?: number): Conditions {
  const month = Number(dateIso.slice(5, 7));
  let cond: Conditions = month >= 6 && month <= 8 ? "hot" : month === 5 || month === 9 ? "moderate" : "cool";
  if (maxAltitudeM && maxAltitudeM > 1600) cond = cond === "hot" ? "moderate" : "cool";
  return cond;
}

/** "08:00" plus hours → "14:30"; wraps past midnight. */
export function clockAt(start: string, hours: number): string {
  const [h, m] = start.split(":").map(Number);
  const total = Math.round(h * 60 + m + hours * 60);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${hh < 10 ? "0" : ""}${hh}:${mm < 10 ? "0" : ""}${mm}`;
}

export const DEFAULT_START = "08:00";
