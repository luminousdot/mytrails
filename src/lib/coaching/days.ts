// Days, weeks and what a planned day shows. Pure: no database, no React.
// A day is always a "YYYY-MM-DD" string. Arithmetic is done in UTC on that
// string, so clock changes can't move a day; only todayIn knows a time zone.
import type { Item, Workout } from "./workout";

export type Note = { title: string; text: string; private: boolean };
export type Planned = {
  id: string;
  day: string;
  kind: "workout" | "rest" | "note";
  status: "draft" | "published";
  version: number;
  workout: Workout | null;
  libraryId: string | null;
  note: Note | null;
};
export type RaceInput = { raceId: string | null; name: string; day: string; km: number; climb: number | null; note: string };
export type Race = RaceInput & { id: string; main: boolean };
export type DayView = {
  day: string;
  kind: "workouts" | "rest" | "none";
  workouts: Planned[];
  rest: Planned | null;
  notes: Planned[];
  races: Race[];
};

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const toUtc = (day: string) => {
  const [, y, m, d] = DAY.exec(day)!;
  return Date.UTC(+y, +m - 1, +d);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A real calendar date between 2020 and 2100. */
export function isDay(x: unknown): x is string {
  if (typeof x !== "string") return false;
  const m = DAY.exec(x);
  if (!m || +m[1] < 2020 || +m[1] > 2100) return false;
  return fromUtc(toUtc(x)) === x;
}

export function addDays(day: string, n: number): string {
  return fromUtc(toUtc(day) + n * 86_400_000);
}

export function mondayOf(day: string): string {
  const weekday = (new Date(toUtc(day)).getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(day, -weekday);
}

/** Seven days, Monday first. */
export function weekOf(day: string): string[] {
  const monday = mondayOf(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** The whole weeks that cover the month `day` is in. */
export function monthGrid(day: string): { from: string; to: string } {
  const first = `${day.slice(0, 7)}-01`;
  const d = new Date(toUtc(first));
  const last = fromUtc(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return { from: mondayOf(first), to: addDays(mondayOf(last), 6) };
}

/** Which days a calendar loads: the month around a day, plus the two weeks a phone shows from it. */
export function calendarRange(day: string): { from: string; to: string } {
  const grid = monthGrid(day);
  const monday = mondayOf(day);
  const last = addDays(monday, 13);
  return { from: grid.from < monday ? grid.from : monday, to: grid.to > last ? grid.to : last };
}

export function todayIn(now: Date, timeZone = "Europe/Belgrade"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** What each day shows. A rest on a day with a workout is ignored, not deleted. */
export function dayViews(days: string[], entries: Planned[], races: Race[] = []): DayView[] {
  return days.map((day) => {
    const here = entries.filter((e) => e.day === day);
    const workouts = here.filter((e) => e.kind === "workout");
    const rest = here.find((e) => e.kind === "rest") ?? null;
    return {
      day,
      kind: workouts.length ? "workouts" : rest ? "rest" : "none",
      workouts,
      rest,
      notes: here.filter((e) => e.kind === "note"),
      races: races.filter((r) => r.day === day),
    };
  });
}

const isPrivate = (e: Planned) => e.kind === "note" && !!e.note?.private;

/** What a week holds. Screens pass `items` to `totals` from workout.ts. */
export function weekLoad(entries: Planned[]): { items: Item[]; drafts: Planned[] } {
  return {
    items: entries.flatMap((e) => (e.kind === "workout" && e.workout ? e.workout.items : [])),
    drafts: entries.filter((e) => e.status === "draft" && !isPrivate(e)),
  };
}

const text = (x: unknown, min: number, max: number): string | null => {
  if (typeof x !== "string") return null;
  const t = x.trim();
  return t.length >= min && t.length <= max ? t : null;
};

export function cleanRace(x: unknown): RaceInput | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const name = text(r.name, 1, 120);
  const note = r.note === undefined ? "" : text(r.note, 0, 500);
  const raceId = r.raceId === null || r.raceId === undefined ? null : text(r.raceId, 1, 100);
  const km = r.km;
  const climb = r.climb ?? null;
  if (name === null || note === null || !isDay(r.day)) return null;
  if (r.raceId != null && raceId === null) return null;
  if (typeof km !== "number" || !Number.isFinite(km) || km <= 0 || km > 400) return null;
  if (climb !== null && (typeof climb !== "number" || !Number.isInteger(climb) || climb < 0 || climb > 30_000)) return null;
  return { raceId, name, day: r.day, km, climb, note };
}

export function cleanNote(x: unknown): Note | null {
  if (!x || typeof x !== "object") return null;
  const n = x as Record<string, unknown>;
  const title = text(n.title, 1, 120);
  const body = n.text === undefined ? "" : text(n.text, 0, 2000);
  if (title === null || body === null || typeof n.private !== "boolean") return null;
  return { title, text: body, private: n.private };
}

export function mainRace(races: Race[]): Race | null {
  return races.find((r) => r.main) ?? null;
}

/**
 * A race picked from mytrail.run shows on the date the calendar has now, so a
 * moved race moves here too. One no longer listed keeps the saved details and
 * is marked `unlisted`. `listedDay` gives a listed race's start day, or null.
 */
export function followListing(races: Race[], listedDay: (raceId: string) => string | null | undefined): (Race & { unlisted?: true })[] {
  return races.map((r) => {
    if (!r.raceId) return r;
    const day = listedDay(r.raceId);
    return day ? { ...r, day } : { ...r, unlisted: true as const };
  });
}

/** Races on the calendar the site shows (pass every race it lists), in date order. */
export function onCalendar(races: Race[], calendar: { id: string; date_start: string }[]) {
  const listed = new Map(calendar.map((r) => [r.id, r.date_start] as const));
  return followListing(races, (id) => listed.get(id)).sort((a, b) => a.day.localeCompare(b.day));
}
