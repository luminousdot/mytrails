// A made-up conversation for a demo runner, drawn from their made-up runs, until messages can
// be stored and sent. The same every time. The words are data, so they are in Serbian only.
import type { FeedRun } from "./demoRuns.ts";

export type Message = { id: string; from: "runner" | "coach"; day: string; text: string; /** The run it is about. */ run?: string };

const REPLIES = ["Bravo, samo tako!", "Odlično. Sutra lagano, da se noge odmore.", "Super, baš to smo hteli."];
const SHOWN = 4;

/** Oldest first. The coach has answered all but the latest, so there is always one to reply to. */
export function demoMessages(runs: FeedRun[]): Message[] {
  const told = runs.filter((r) => r.pain || r.note).slice(0, SHOWN).reverse();
  return told.flatMap((r, i): Message[] => {
    const about = { day: r.day, run: r.workout.name };
    const text = [r.note, r.pain && `${r.pain}.`].filter(Boolean).join(" ");
    const reply = r.pain ? "Hvala što javljaš. Bez dugih spustova dok ne prođe, pa vidimo."
      : r.outcome === "missed" ? "Bez brige, pomerićemo ga. Javi kad budeš za trčanje."
        : r.outcome === "partly" ? "U redu je i kraće. Ne nadoknađuj, idemo dalje po planu." : REPLIES[i % REPLIES.length];
    const said: Message = { id: `${r.id}-r`, from: "runner", text, ...about };
    return i === told.length - 1 ? [said] : [said, { id: `${r.id}-c`, from: "coach", day: r.day, text: reply }];
  });
}
