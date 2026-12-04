import "server-only";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import dataset from "../../data/races.json";
import { cacheLife, cacheTag } from "next/cache";
import { getPublished, ORGANIZER_PROFILES, PUBLISHED_TAG } from "./organizer";
import { daysUntil } from "./race-utils";
import type { AidStation, Race, RaceDataset } from "./types";

// The one place the app reads race data: the crawled demo dataset with races
// organisers published on top (theirs win, by race id). Swapping in a
// database means changing this function, not the screens.
export async function getRaces(): Promise<RaceDataset> {
  const data = dataset as RaceDataset;
  const published = await getPublished();
  const byId = new Map<string, Race>(data.races.map((r) => [r.id, r]));
  for (const race of published) byId.set(race.id, race);
  return {
    ...data,
    races: [...byId.values()].sort((a, b) => a.date_start.localeCompare(b.date_start)),
  };
}

/** A race as crawled, before any organiser edits; claims start from it. */
export async function getListedRace(raceId: string): Promise<Race | undefined> {
  return (dataset as RaceDataset).races.find((r) => r.id === raceId);
}

export async function getRace(slug: string) {
  const { races } = await getRaces();
  return races.find((r) => r.slug === slug) ?? null;
}

/** [km, metres] points along the race's GPX track, or null when it has none. */
export async function getProfile(raceId: string): Promise<[number, number][] | null> {
  "use cache";
  cacheTag(PUBLISHED_TAG);
  // An organiser's own track wins over the crawled one.
  for (const dir of [ORGANIZER_PROFILES, path.join(process.cwd(), "data", "profiles")]) {
    try {
      return JSON.parse(await readFile(path.join(dir, `${raceId}.json`), "utf8"));
    } catch {}
  }
  return null;
}

/** [lng, lat, km] points along the race's route for the map, or null when it has none. */
/**
 * Made-up aid stations for the race map mock (data/samples/aid-stations.json),
 * by distance name. Real ones come from organisers.
 */
export async function getSampleAidStations(raceId: string): Promise<Record<string, AidStation[]> | null> {
  try {
    const all = JSON.parse(await readFile(path.join(process.cwd(), "data", "samples", "aid-stations.json"), "utf8"));
    return all[raceId] ?? null;
  } catch {
    return null;
  }
}

export async function getRoute(raceId: string): Promise<[number, number, number][] | null> {
  "use cache";
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "data", "routes", `${raceId}.json`), "utf8"));
  } catch {
    return null;
  }
}

/**
 * The home hero's map: the soonest upcoming race whose course and profile we
 * have. Cached for an hour, since "upcoming" depends on today's date.
 */
export async function getHeroCourse(): Promise<{
  race: Race;
  route: [number, number, number][];
  points: [number, number][];
} | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLISHED_TAG);
  const { races } = await getRaces();
  for (const race of races.filter((r) => r.profile && daysUntil(r.date_start) >= 0).slice(0, 12)) {
    const [route, points] = await Promise.all([getRoute(race.id), getProfile(race.id)]);
    if (route && points) return { race, route, points };
  }
  return null;
}

/** Races whose course we have as a route, so their pages open on the map. */
export async function getCourseRaces(): Promise<Race[]> {
  "use cache";
  cacheTag(PUBLISHED_TAG);
  const ids = new Set(
    (await readdir(path.join(process.cwd(), "data", "routes")).catch(() => [] as string[]))
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.slice(0, -5)),
  );
  const { races } = await getRaces();
  return races.filter((r) => r.profile && ids.has(r.id));
}
