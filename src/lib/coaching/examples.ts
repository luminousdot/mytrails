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
  example("kratko", "Kratko za oporavak", [step("run", 25, 2)], "Toliko lagano da ti deluje presporo."),
  example("kratko", "Kratko sa ubrzanjima uzbrdo", [step("run", 30, [3, 4]), times(6, step("run", 1 / 3, 8, "up"), step("recovery", 1.5, 2, "down")), cooldown(5)],
    "Blag uspon, kratak i brz korak. Nazad polako."),
  example("srednje", "Srednje lagano", [step("run", 60, [3, 4])]),
  example("srednje", "Srednje sa jačim krajem", [step("run", 55, [3, 4]), step("run", 15, [5, 6]), cooldown(5)],
    "Poslednjih 15 minuta jače, ali pod kontrolom."),
  example("srednje", "Srednje brdovito", [step("run", 70, [3, 5])], "Uzbrdo mirno, nizbrdo opušteno. Napor vodi, a ne tempo."),
  example("srednje", "Srednje sve jače", [step("run", 20, [3, 4]), step("run", 35, [4, 6], "any", { build: true }), cooldown(10)],
    "Svakih desetak minuta malo jače. Na kraju i dalje imaš rezervu."),
  example("dužina", "Dužina 2 h", [step("run", 120, [3, 4])], "Jedi i pij od prvog sata."),
  example("dužina", "Duga dužina 3 h", [step("run", 120, [4, 5]), step("run", 60, [5, 7], "any", { build: true })],
    "Prva dva sata mirno, treći sve jače. Vežbaj ishranu za trku."),
  example("dužina", "Dužina sa tempom pri kraju", [step("run", 80, [3, 4]), step("run", 20, [6, 7]), cooldown(10)],
    "Tempo na umornim nogama. Ako prvih 80 minuta nije bilo lagano, preskoči ga."),
  example("dužina", "Dužina sa spustovima", [step("run", 60, [4, 5]), times(4, step("run", 6, [6, 7], "down"), step("recovery", 8, [3, 4], "up")), cooldown(10)],
    "Spustovi brzi, ali pod kontrolom. Posle ovoga bar dva lagana dana."),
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
  example("trail", "Kratka brda 8 × 30 s", [warmup(20), times(8, step("run", 0.5, [8, 9], "up"), step("recovery", 1.5, 2, "down")), cooldown(15)],
    "Brzo i lepim korakom. Odmori se koliko treba da svako bude isto."),
  example("trail", "Brda 6 × 90 s", [warmup(20), times(6, step("run", 1.5, [7, 8], "up"), step("recovery", 2.5, 2, "down")), cooldown(15)],
    "Uspon na kom možeš da trčiš celo ponavljanje."),
  example("trail", "Brda 4 × 4 min", [warmup(20), times(4, step("run", 4, [6, 8], "up"), step("recovery", 4, 2, "down")), cooldown(10)],
    "Prvo najlakše, poslednje najjače."),
  example("trail", "Jedan dug uspon 25 min", [warmup(20), step("run", 25, [6, 7], "up"), step("cooldown", 20, [2, 3], "down")],
    "Bez prekida i ravnomerno. Može i na traci sa nagibom."),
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
