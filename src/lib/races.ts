import "server-only";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import dataset from "../../data/races.json";
import { cacheLife, cacheTag } from "next/cache";
import { getPublished, getHiddenRaceIds, PUBLISHED_TAG } from "./organizer";
import { readDoc } from "./store";
import { daysUntil } from "./race-utils";
import type { AidStation, Race, RaceDataset } from "./types";

// The one place the app reads race data: the crawled demo dataset with races
// organisers published on top (theirs win, by race id). Swapping in a
// database means changing this function, not the screens.
/** `includeHidden` keeps races a moderator hid, for the screen that can restore them. */
export async function getRaces({ includeHidden = false }: { includeHidden?: boolean } = {}): Promise<RaceDataset> {
  // Cached so every page can prerender; organiser publishes and moderator hides update PUBLISHED_TAG.
  "use cache";
  cacheTag(PUBLISHED_TAG);
  const data = dataset as RaceDataset;
  const [published, tracks, hiddenIds] = await Promise.all([getPublished(), getTracks(), getHiddenRaceIds()]);
  const byId = new Map<string, Race>(data.races.map((r) => [r.id, r]));
  for (const race of published) byId.set(race.id, race);
  return {
    ...data,
    races: [...byId.values()]
      .filter((r) => includeHidden || !hiddenIds.has(r.id))
      .map((r) => (tracks.has(r.id) ? { ...r, track: tracks.get(r.id) } : r))
      .sort((a, b) => a.date_start.localeCompare(b.date_start)),
  };
}

const ROUTES = path.join(process.cwd(), "data", "routes");
const TRACK_POINTS = 80;
let tracksOnce: Promise<Map<string, [number, number][]>> | null = null;

/** Every route thinned to ~80 [lng, lat] points, read once: enough to draw on a card's map. */
function getTracks() {
  tracksOnce ??= (async () => {
    const tracks = new Map<string, [number, number][]>();
    const files = await readdir(ROUTES).catch(() => [] as string[]);
    for (const file of files.filter((f) => f.endsWith(".json"))) {
      const route: [number, number, number][] = JSON.parse(await readFile(path.join(ROUTES, file), "utf8"));
      const step = Math.max(1, Math.floor(route.length / TRACK_POINTS));
      const thin = route.filter((_, i) => i % step === 0 || i === route.length - 1);
      tracks.set(file.slice(0, -5), thin.map(([lng, lat]) => [Math.round(lng * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4]));
    }
    return tracks;
  })();
  return tracksOnce;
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
  const own = await readDoc<[number, number][] | null>(`profiles/${raceId}`, null);
  if (own) return own;
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "data", "profiles", `${raceId}.json`), "utf8"));
  } catch {
    return null;
  }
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

export type HeroCourse = { race: Race; route: [number, number, number][]; points: [number, number][] };

/**
 * Every race whose course and profile we have, for the home hero's list and
 * map: upcoming ones first (soonest first), then past ones (latest first).
 */
export async function getHeroCourses(): Promise<HeroCourse[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLISHED_TAG);
  const { races } = await getRaces();
  const withProfile = races.filter((r) => r.profile);
  const upcoming = withProfile.filter((r) => daysUntil(r.date_start) >= 0);
  const past = withProfile.filter((r) => daysUntil(r.date_start) < 0).reverse();
  const courses = await Promise.all(
    [...upcoming, ...past].map(async (race) => {
      const [route, points] = await Promise.all([getRoute(race.id), getProfile(race.id)]);
      return route && points ? { race, route, points } : null;
    }),
  );
  return courses.filter((c): c is HeroCourse => c !== null);
}

/** The next `n` races that haven't finished, for the home page strip. Cached so pages can prerender. */
export async function getUpcomingRaces(n: number): Promise<Race[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLISHED_TAG);
  const { races } = await getRaces();
  return races.filter((r) => daysUntil(r.date_end ?? r.date_start) >= 0).slice(0, n);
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

/**
 * Upcoming races for the runner tools' pickers: only races with at least one
 * distance in km, without the heavy fields (course line, photos, text).
 */
export async function getToolRaces(): Promise<Race[]> {
  return lightRaces(0);
}

/**
 * The same, plus races that ended in the last five weeks: the leg strength
 * tool keeps a runner in recovery after a race they saved.
 */
export async function getStrengthRaces(): Promise<Race[]> {
  return lightRaces(-35);
}

/** Races ending no earlier than `fromDays` from today, in the light shape. */
async function lightRaces(fromDays: number): Promise<Race[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLISHED_TAG);
  const { races } = await getRaces();
  return races
    .filter((r) => daysUntil(r.date_end ?? r.date_start) >= fromDays && r.distances.some((d) => d.distance_km))
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      country: r.country,
      city: r.city,
      date_start: r.date_start,
      date_end: r.date_end,
      lat: r.lat,
      lng: r.lng,
      profile: r.profile,
      distances: r.distances,
      source: r.source,
    }));
}
