// Server only: reads the race calendar.
import { getRaces } from "../races";
import { onCalendar, type Race } from "./days";

/**
 * A runner's races on the calendar the site shows: organiser races and edits included,
 * hidden races left out (so they read as unlisted). In date order.
 */
export async function withListedDates(races: Race[]) {
  return onCalendar(races, races.some((r) => r.raceId) ? (await getRaces()).races : []);
}
