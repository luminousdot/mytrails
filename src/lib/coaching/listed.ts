// Server only: reads the race calendar.
import { getListedRace } from "../races";
import { followListing, type Race } from "./days";

/** A runner's races with each mytrail.run race on the calendar's current date, in date order. */
export async function withListedDates(races: Race[]) {
  const listed = new Map(await Promise.all(races.filter((r) => r.raceId).map(async (r) =>
    [r.raceId!, (await getListedRace(r.raceId!))?.date_start ?? null] as const)));
  return followListing(races, (id) => listed.get(id)).sort((a, b) => a.day.localeCompare(b.day));
}
