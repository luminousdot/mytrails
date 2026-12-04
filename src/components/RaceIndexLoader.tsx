import { toSummiRace } from "../lib/ask-summi";
import { RaceIndexInit } from "../lib/race-index";
import { getRaces } from "../lib/races";
import { app } from "../resources/app";
import { AskSummi } from "./AskSummi";

// Reads the calendar on the server once, slims each race, and hands it to the
// browser for Ask Summi and the header search.
export async function RaceIndexLoader() {
  const { races, series } = await getRaces();
  const slim = races.map(toSummiRace);
  return (
    <>
      <RaceIndexInit races={slim} series={series.map((s) => ({ slug: s.slug, title: s.title }))} />
      {app.askSummi && <AskSummi races={slim} />}
    </>
  );
}
