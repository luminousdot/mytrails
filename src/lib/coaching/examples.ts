// Example workouts for a coach's library, one or more of each usual kind, to start from
// and change. Like the demo runners' plans they are data, so they are in Serbian only.

import { randomUUID } from "node:crypto";
import { cooldown, step, warmup } from "./demo.ts";
import type { Db } from "./library";
import type { Item, Step, Workout } from "./workout";

const times = (n: number, ...steps: Step[]): Item => ({ type: "repeat", times: n, steps });
const jog = (minutes: number) => step("recovery", minutes, 2);
const example = (tag: string, name: string, items: Item[], notes = ""): Workout => ({ name, notes, tags: [tag], items });

export const EXAMPLE_WORKOUTS: Workout[] = [
  example("kratko", "Kratko lagano", [step("run", 30, [2, 3])], "Tempo na kom možeš da pričaš."),
  example("kratko", "Kratko sa ubrzanjima", [step("run", 30, [3, 4]), times(6, step("run", 1 / 3, 8, "flat"), jog(1)), cooldown(5)],
    "Ubrzanja su brza, ali opuštena."),
  example("srednje", "Srednje lagano", [step("run", 60, [3, 4])]),
  example("srednje", "Srednje sa jačim krajem", [step("run", 55, [3, 4]), step("run", 15, [5, 6]), cooldown(5)],
    "Poslednjih 15 minuta jače, ali pod kontrolom."),
  example("dužina", "Dužina 2 h", [step("run", 120, [3, 4])], "Jedi i pij od prvog sata."),
  example("dužina", "Duga dužina 3 h", [step("run", 120, [4, 5]), step("run", 60, [5, 7], "any", { build: true })],
    "Prva dva sata mirno, treći sve jače. Vežbaj ishranu za trku."),
  example("fartlek", "Fartlek 10 × 1 min", [warmup(15), times(10, step("run", 1, [7, 8]), jog(1)), cooldown(10)],
    "Po osećaju, na bilo kom terenu."),
  example("fartlek", "Fartlek piramida", [
    warmup(15),
    ...[1, 2, 3, 4, 3, 2, 1].flatMap((minutes) => [step("run", minutes, [6, 8]), jog(minutes === 1 ? 1 : 2)]),
    cooldown(10),
  ], "1-2-3-4-3-2-1 minut. Što kraće, to brže."),
  example("tempo", "Tempo 25 min", [warmup(15), step("run", 25, [6, 7], "flat"), cooldown(10)], "Ravnomerno od početka do kraja."),
  example("tempo", "Tempo 3 × 10 min", [warmup(15), times(3, step("run", 10, [6, 7], "flat"), jog(3)), cooldown(10)]),
  example("trail", "Trail usponi 5 × 100 m", [
    warmup(20),
    times(5, step("run", 1, [7, 8], "up", { length: { by: "climb", meters: 100, estSeconds: 420 } }),
      step("recovery", 4, 3, "down", { length: { by: "lap", seconds: 240 } })),
    cooldown(10),
  ], "Hodanje je u redu kad je strmo."),
  example("trail", "Trail spustovi 6 × 2 min", [
    warmup(20), times(6, step("run", 2, [6, 7], "down"), step("recovery", 3, [3, 4], "up")), cooldown(10),
  ], "Kratak korak, pogled napred. Bez forsiranja na tehničkom delu."),
];

/** Adds the examples to a coach's library. One whose name is already there is left alone, so running it again is harmless. */
export async function addExampleWorkouts(db: Db, coachId: string): Promise<{ added: string[]; kept: string[] }> {
  const { rows } = await db.query<{ name: string }>("select name from coaching_workouts where coach_id = $1 and deleted_at is null", [coachId]);
  const have = new Set(rows.map((r) => r.name));
  const missing = EXAMPLE_WORKOUTS.filter((w) => !have.has(w.name));
  // The library shows the newest first, so each one is a moment older than the one before it.
  await db.query(
    `insert into coaching_workouts (coach_id, request_id, name, notes, tags, items, created_at)
     select $1, x.request_id, x.name, x.notes, array(select jsonb_array_elements_text(x.tags)), x.items, now() - x.place * interval '1 millisecond'
       from jsonb_to_recordset($2::jsonb) as x(request_id uuid, name text, notes text, tags jsonb, items jsonb, place int)`,
    [coachId, JSON.stringify(missing.map((w, place) => ({ ...w, place, request_id: randomUUID() })))],
  );
  return { added: missing.map((w) => w.name), kept: EXAMPLE_WORKOUTS.filter((w) => have.has(w.name)).map((w) => w.name) };
}
