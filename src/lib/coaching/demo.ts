// Five made-up runners with the last month already planned and published, so a
// coach (or we) can see the screens in use. Removing one works like ending
// coaching with any demo runner: everything about it goes.
// The names and workouts are data, like a real coach's, so they are in Serbian only.

import { randomUUID } from "node:crypto";
import { addDays, mondayOf, type Note, type Race } from "./days.ts";
import type { Db } from "./library";
import type { Profile } from "./person";
import type { Item, Range, Step, StepKind, Terrain, Workout } from "./workout";

export const step = (kind: StepKind, minutes: number, rpe: number | [number, number], terrain: Terrain = "any", extra: Partial<Step> = {}): Step => {
  const r: Range = typeof rpe === "number" ? { min: rpe, max: rpe } : { min: rpe[0], max: rpe[1] };
  return { type: "step", kind, length: { by: "time", seconds: Math.round(minutes * 60) }, rpe: r, terrain, ...extra };
};
export const warmup = (minutes: number) => step("warmup", minutes, [2, 4]);
export const cooldown = (minutes: number) => step("cooldown", minutes, [2, 3]);
const five = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

/** Each takes the length of a usual week's session in minutes, already scaled for the week. */
const WORKOUTS = {
  easy: (min: number): Workout => ({ name: "Lagano trčanje", notes: "", tags: ["lagano"], items: [step("run", five(min), [3, 4])] }),
  strides: (min: number): Workout => ({
    name: "Lagano + ubrzanja", notes: "Ubrzanja su brza, ali opuštena.", tags: ["lagano"],
    items: [step("run", five(min - 10), [3, 4]), { type: "repeat", times: 6, steps: [step("run", 1 / 3, 8, "flat"), step("recovery", 1, 2)] }, cooldown(5)],
  }),
  hills: (min: number): Workout => {
    const times = Math.min(10, Math.max(4, Math.round((min - 30) / 5)));
    return {
      name: `Uzbrdo ${times} × 3 min`, notes: "Isti napor od prvog do poslednjeg.", tags: ["uzbrdo", "intervali"],
      items: [warmup(20), { type: "repeat", times, steps: [step("run", 3, [7, 8], "up"), step("recovery", 2, 2, "down")] }, cooldown(10)],
    };
  },
  climb: (min: number): Workout => {
    const times = Math.min(8, Math.max(3, Math.round((min - 30) / 11)));
    return {
      name: `Usponi ${times} × 100 m`, notes: "Hodanje je u redu kad je strmo.", tags: ["uzbrdo", "uspon"],
      items: [warmup(20),
        { type: "repeat", times, steps: [step("run", 1, [7, 8], "up", { length: { by: "climb", meters: 100, estSeconds: 420 } }),
          step("recovery", 4, 3, "down", { length: { by: "lap", seconds: 240 } })] },
        cooldown(10)],
    };
  },
  tempo: (min: number): Workout => ({
    name: "Tempo po ravnom", notes: "", tags: ["tempo"],
    items: [warmup(15), step("run", five(min - 25), [6, 7], "flat"), cooldown(10)],
  }),
  long: (min: number): Workout => ({
    name: "Dužina u brdima", notes: "Jedi i pij od prvog sata.", tags: ["dužina"],
    items: [step("run", five((min * 2) / 3), [4, 5]), step("run", five(min / 3), [5, 7], "any", { build: true })] satisfies Item[],
  }),
};
type Session = [kind: keyof typeof WORKOUTS, minutes: number];

type DemoRunner = {
  profile: Profile;
  races: (Omit<Race, "id">)[];
  /** Monday first; null is a free day. */
  week: (Session | "rest" | null)[];
  /** Days counted from today, so the notes stay in the last month. */
  notes: (Note & { ago: number })[];
  /** Next week is prepared but not published. */
  draft: boolean;
};

const race = (raceId: string, name: string, day: string, km: number, climb: number | null, main: boolean, note = ""): Omit<Race, "id"> =>
  ({ raceId, name, day, km, climb, main, note });

export const DEMO_RUNNERS: DemoRunner[] = [
  {
    profile: { name: "Jelena Marković", hours: "6-8", days: [1, 3, 5, 6], injuries: "" },
    races: [race("itra-127270", "Divča Winter Trail", "2027-03-07", 12.8, 622, false), race("itra-127271", "Jablanik Trail", "2027-04-25", 17.3, 903, true, "Cilj ispod 2:15")],
    week: ["rest", ["hills", 60], null, ["easy", 50], "rest", ["long", 110], ["easy", 40]],
    notes: [{ ago: 11, title: "Odlični usponi", text: "Poslednji je bio jednako jak kao prvi.", private: false }],
    draft: true,
  },
  {
    profile: { name: "Nikola Ilić", hours: "8+", days: [0, 1, 3, 5, 6], injuries: "" },
    races: [race("mr-197", "8. Kolo Vojvođanske Treking Lige", "2026-12-06", 20.6, null, false), race("itra-126931", "Tara Ultra Trail", "2027-06-05", 69, 3036, true, "Prva ultra")],
    week: [["easy", 45], ["climb", 85], "rest", ["tempo", 65], null, ["long", 170], ["easy", 60]],
    notes: [{ ago: 5, title: "Hrana na dužini", text: "Probaj 60 g ugljenih hidrata na sat.", private: false }],
    draft: false,
  },
  {
    profile: { name: "Milica Pavlović", hours: "4-6", days: [1, 3, 6], injuries: "Levo koleno, osetljivo na duge spustove." },
    races: [race("itra-118070", "Avala Trail Race", "2027-03-13", 17.9, 844, true)],
    week: [null, ["strides", 50], "rest", ["tempo", 50], null, "rest", ["long", 85]],
    notes: [
      { ago: 16, title: "Koleno", text: "Bolelo posle spusta. Dve nedelje bez dugih nizbrdica.", private: true },
      { ago: 4, title: "Koleno je dobro", text: "Vraćamo spustove polako.", private: false },
    ],
    draft: true,
  },
  {
    profile: { name: "Stefan Kovačević", hours: "6-8", days: [0, 2, 3, 5], injuries: "" },
    races: [race("itra-121112", "50th Fruška Gora Trail", "2027-04-24", 42, 2090, true), race("itra-121721", "Vučko Trail", "2027-06-18", 27, 1300, false)],
    week: [["easy", 50], "rest", ["hills", 70], ["easy", 45], "rest", ["long", 140], null],
    notes: [{ ago: 9, title: "Prebrzo na laganim danima", text: "Podsetiti ga da lagano ostane lagano.", private: true }],
    draft: false,
  },
  {
    // New to trail running and without a race, so the empty states show too.
    profile: { name: "Ivana Đurić", hours: "0-4", days: [2, 5], injuries: "" },
    races: [],
    week: [null, null, ["strides", 40], "rest", null, ["easy", 55], null],
    notes: [],
    draft: false,
  },
];

/** How the weeks before this one, this one and the next compare to a usual week: up for three, an easier one, then on. */
const LOAD: [week: number, load: number][] = [[-5, 0.8], [-4, 0.9], [-3, 1], [-2, 0.7], [-1, 1], [0, 1.1], [1, 1.15]];

export type DemoEntry = { day: string; status: "draft" | "published" } & (
  | { kind: "workout"; workout: Workout } | { kind: "rest" } | { kind: "note"; note: Note });

/** Everything planned for a demo runner around `today`. A race day has the race alone. */
export function demoPlan(r: DemoRunner, today: string): DemoEntry[] {
  const monday = mondayOf(today);
  const raceDays = new Set(r.races.map((x) => x.day));
  const entries: DemoEntry[] = [];
  for (const [week, load] of LOAD) {
    if (week === 1 && !r.draft) continue;
    const status = week === 1 ? "draft" : "published";
    r.week.forEach((session, i) => {
      const day = addDays(monday, week * 7 + i);
      if (!session || raceDays.has(day)) return;
      if (session === "rest") entries.push({ day, status, kind: "rest" });
      else entries.push({ day, status, kind: "workout", workout: WORKOUTS[session[0]](session[1] * load) });
    });
  }
  for (const { ago, ...note } of r.notes)
    entries.push({ day: addDays(today, -ago), kind: "note", note, status: note.private ? "draft" : "published" });
  return entries;
}

/** Adds the five to a coach, each in one statement. One the coach already has is left alone, so running it again is harmless. */
export async function addDemoRunners(db: Db, coachId: string, today: string): Promise<{ added: string[]; kept: string[] }> {
  const { rows } = await db.query<{ name: string }>(
    `select p.name from coaching_links l join coaching_profiles p on p.athlete_id = l.athlete_id
      where l.coach_id = $1 and l.demo and l.ended_at is null`, [coachId]);
  const have = new Set(rows.map((r) => r.name));
  const added: string[] = [];
  const kept: string[] = [];
  for (const r of DEMO_RUNNERS) {
    const { name, hours, days, injuries } = r.profile;
    if (have.has(name)) { kept.push(name); continue; }
    const plan = demoPlan(r, today).map((e) => ({
      request_id: randomUUID(), day: e.day, kind: e.kind, status: e.status,
      name: e.kind === "workout" ? e.workout.name : e.kind === "note" ? e.note.title : "",
      notes: e.kind === "workout" ? e.workout.notes : e.kind === "note" ? e.note.text : "",
      tags: e.kind === "workout" ? e.workout.tags : [],
      items: e.kind === "workout" ? e.workout.items : null,
      private: e.kind === "note" && e.note.private,
    }));
    await db.query(
      `with link as (
         insert into coaching_links (coach_id, athlete_id, consent_version, demo, started_at)
         values ($1, $2, 'demo', true, $3::date) returning athlete_id
       ), profile as (
         insert into coaching_profiles (athlete_id, name, hours, days, injuries) select athlete_id, $4, $5, $6::int[], $7 from link
       ), races as (
         insert into coaching_races (athlete_id, race_id, name, day, km, climb, note, main, created_by)
         select athlete_id, x."raceId", x.name, x.day, x.km, x.climb, x.note, x.main, $1
           from link, jsonb_to_recordset($8::jsonb) as x("raceId" text, name text, day date, km numeric, climb int, note text, main boolean)
       )
       insert into coaching_planned (request_id, coach_id, athlete_id, day, kind, status, name, notes, tags, items, private, published_at)
       select x.request_id, $1, athlete_id, x.day, x.kind, x.status, x.name, x.notes,
              array(select jsonb_array_elements_text(x.tags)), nullif(x.items, 'null'::jsonb), x.private,
              case when x.status = 'published' then x.day - interval '7 days' end
         from link, jsonb_to_recordset($9::jsonb)
           as x(request_id uuid, day date, kind text, status text, name text, notes text, tags jsonb, items jsonb, private boolean)`,
      [coachId, `demo:${randomUUID()}`, addDays(mondayOf(today), -35), name, hours, days, injuries, JSON.stringify(r.races), JSON.stringify(plan)],
    );
    added.push(name);
  }
  return { added, kept };
}
