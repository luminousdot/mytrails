import { toSamRace } from "../lib/ask-sam";
import { getRaces } from "../lib/races";
import { AskSam } from "./AskSam";

// Reads the calendar on the server and hands Sam the slim version of each race.
export async function AskSamLoader() {
  const { races } = await getRaces();
  return <AskSam races={races.map(toSamRace)} />;
}
