// Maths behind the free runner tools (/tools): steepness, trail finish times
// from a flat pace or an ITRA performance index, and a season of training blocks.
// Rules of thumb, not physiology: every result is shown as a range.
// Pure functions, no imports: the pages, the tests and Node all read this file.

export type Terrain = "smooth" | "mixed" | "technical";
export type Steepness = "runnable" | "rolling" | "hilly" | "mountain";

/** Extra time on rough ground, on top of the climb. */
export const TERRAIN_FACTOR: Record<Terrain, number> = { smooth: 1, mixed: 1.1, technical: 1.22 };

/** Every 100 m of climb costs about as much as 1 km on the flat. */
export const CLIMB_PER_KM = 100;

/** Metres climbed per km of course. */
export function steepness(km?: number, gainM?: number): number | null {
  if (!km || gainM == null || km <= 0) return null;
  return Math.round(gainM / km);
}

export function steepnessClass(mPerKm: number | null): Steepness | null {
  if (mPerKm == null) return null;
  if (mPerKm < 15) return "runnable";
  if (mPerKm < 30) return "rolling";
  if (mPerKm < 45) return "hilly";
  return "mountain";
}

/** Distance as if it were all on the flat. */
export function flatKm(km: number, gainM: number): number {
  return km + gainM / CLIMB_PER_KM;
}

/**
 * Slow-down for long days: none up to a marathon's worth of effort, then a
 * Riegel-style fade, so a 100 km day is not just two 50s.
 */
export function fatigue(effortKm: number): number {
  return effortKm <= 42 ? 1 : Math.pow(effortKm / 42, 0.07);
}

/** Minutes stopped at aid stations: none up to a marathon, then ~3 min every 10 km. */
export function defaultAidMinutes(km: number): number {
  return km <= 42 ? 0 : Math.round(km / 10) * 3;
}

/** Spread around the likely time: a good day and a tough day. */
export const GOOD_DAY = 0.93;
export const TOUGH_DAY = 1.12;

export type Estimate = { likely: number; good: number; tough: number; effortKm: number };

/** Times in minutes. */
function spread(likely: number, effortKm: number): Estimate {
  return { likely, good: likely * GOOD_DAY, tough: likely * TOUGH_DAY, effortKm };
}

export type PaceInput = {
  km: number;
  gainM: number;
  /** Easy pace on the flat, minutes per km. */
  flatPace: number;
  terrain: Terrain;
  /** Minutes at aid stations; defaults from the distance. */
  aidMin?: number;
};

/** Finish time from an easy flat pace. */
export function finishFromPace(i: PaceInput): Estimate {
  const ekm = flatKm(i.km, i.gainM);
  const moving = ekm * i.flatPace * TERRAIN_FACTOR[i.terrain] * fatigue(ekm);
  return spread(moving + (i.aidMin ?? defaultAidMinutes(i.km)), ekm);
}

/** The easy flat pace (min/km) a goal finish time (minutes) asks for. */
export function paceForGoal(goalMin: number, i: Omit<PaceInput, "flatPace">): number {
  const ekm = flatKm(i.km, i.gainM);
  const moving = goalMin - (i.aidMin ?? defaultAidMinutes(i.km));
  if (moving <= 0 || ekm <= 0) return 0;
  return moving / (ekm * TERRAIN_FACTOR[i.terrain] * fatigue(ekm));
}

/** Average pace on the course itself, minutes per km. */
export function coursePace(totalMin: number, km: number): number {
  return km > 0 ? totalMin / km : 0;
}

/**
 * The ITRA performance index runs to about 1000 for the best in the world and
 * tracks speed: a 500 runner takes about twice as long as a 1000 one. A 1000
 * runner covers a flat-equivalent km in about 3.1 minutes on a short race.
 */
export const ELITE_PACE = 3.1;
export const INDEX_MIN = 200;
export const INDEX_MAX = 1000;

/** Finish time from an ITRA index; rough ground is already in the index. */
export function finishFromIndex(km: number, gainM: number, index: number, aidMin?: number): Estimate {
  const ekm = flatKm(km, gainM);
  const pace = (ELITE_PACE * 1000) / Math.min(INDEX_MAX, Math.max(INDEX_MIN, index));
  const moving = ekm * pace * fatigue(ekm);
  return spread(moving + (aidMin ?? defaultAidMinutes(km)), ekm);
}

/** 375.4 → "6:15"; minutes to h:mm. */
export function hm(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}:${m < 10 ? "0" : ""}${m}`;
}

/** 6.5 → "6:30"; a pace in min/km to m:ss. */
export function mss(pace: number): string {
  let m = Math.floor(pace);
  let s = Math.round((pace - m) * 60);
  if (s === 60) {
    m += 1;
    s = 0;
  }
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

/** "6:30" → 6.5, "5" → 5; null when it isn't a pace. */
export function parseClock(text: string): number | null {
  const m = /^\s*(\d{1,3})(?:[:.,](\d{1,2}))?\s*$/.exec(text);
  if (!m) return null;
  const sec = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
  if (sec >= 60) return null;
  return Number(m[1]) + sec / 60;
}

// ---------- Season planner ----------

export type Phase = "base" | "build" | "peak" | "taper" | "race" | "recover";

export type Block = { phase: Phase; start: string; end: string; weeks: number };

/** Weeks of each phase before an A race, by its size. */
export function phaseWeeks(km: number): { build: number; peak: number; taper: number; recover: number } {
  if (km >= 80) return { build: 8, peak: 4, taper: 3, recover: 4 };
  if (km >= 45) return { build: 6, peak: 3, taper: 2, recover: 3 };
  return { build: 5, peak: 3, taper: 1, recover: 2 };
}

const DAY = 86_400_000;
function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function parse(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(s: string, n: number): string {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / DAY);
}

/**
 * Training blocks from `today` to the A race and the recovery after it, counted
 * back from race day. When there isn't time for every block, the earliest ones
 * shrink first: base, then build. Taper and peak are kept.
 */
export function seasonBlocks(today: string, raceDate: string, raceKm: number): Block[] {
  const w = phaseWeeks(raceKm);
  const out: Block[] = [];
  let end = addDays(raceDate, -1);
  const back = (phase: Phase, weeks: number) => {
    const startLimit = today;
    let start = addDays(end, -weeks * 7 + 1);
    if (daysBetween(startLimit, start) < 0) start = startLimit;
    const days = daysBetween(start, end) + 1;
    if (days > 0) out.unshift({ phase, start, end, weeks: Math.round((days / 7) * 10) / 10 });
    end = addDays(start, -1);
  };
  back("taper", w.taper);
  back("peak", w.peak);
  back("build", w.build);
  const left = daysBetween(today, end) + 1;
  if (left > 0) back("base", Math.ceil(left / 7));
  out.push({ phase: "race", start: raceDate, end: raceDate, weeks: 0 });
  const recoverEnd = addDays(raceDate, w.recover * 7);
  out.push({ phase: "recover", start: addDays(raceDate, 1), end: recoverEnd, weeks: w.recover });
  return out;
}

export type OtherRaceFit = "good" | "tune-up" | "tight" | "clash" | "after";

/**
 * How another race sits in the plan for the A race: a good long training day,
 * a tune-up (short races in the build or peak), too tight (in the taper or
 * recovery), a clash (within a week either side) or after the plan.
 */
export function otherRaceFit(blocks: Block[], date: string, km: number, aDate: string): OtherRaceFit {
  const gap = daysBetween(date, aDate);
  if (Math.abs(gap) < 7) return "clash";
  const block = blocks.find((b) => daysBetween(b.start, date) >= 0 && daysBetween(date, b.end) >= 0);
  if (!block) return gap < 0 ? "after" : "good";
  if (block.phase === "taper" || block.phase === "recover") return "tight";
  if (block.phase === "peak") return km <= 30 ? "tune-up" : "tight";
  if (block.phase === "build") return km <= 45 ? "tune-up" : "good";
  return "good";
}

/**
 * The season phase a training week (from `monday`) falls in, counted back from
 * the main race, as a guide for the coach. Null for weeks already past, weeks
 * after the race, or a race that has been run.
 */
export function weekPhase(today: string, raceDate: string, raceKm: number, monday: string): Phase | null {
  const sunday = addDays(monday, 6);
  if (raceDate <= today || sunday < today || monday > raceDate) return null;
  // Mid-week names the week; this week is named from today, as the plan starts today.
  const mid = addDays(monday, 3);
  const at = mid < today ? today : mid > raceDate ? raceDate : mid;
  return seasonBlocks(today, raceDate, raceKm).find((b) => b.start <= at && b.end >= at)?.phase ?? null;
}
