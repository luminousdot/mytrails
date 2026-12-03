import { toSummiRace } from "../lib/ask-summi";
import { getRaces } from "../lib/races";
import { AskSummi } from "./AskSummi";

// Reads the calendar on the server and hands Summi the slim version of each race.
export async function AskSummiLoader() {
  const { races } = await getRaces();
  return <AskSummi races={races.map(toSummiRace)} />;
}
