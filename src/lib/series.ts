import "server-only";

import sources from "../../data/sources/mountain-race.json";
import { getRaces } from "./races";
import type { Race, RaceDistance, RaceSeries, SeriesDetail, SeriesEdition, SeriesRace } from "./types";

// Race series read every edition mountain-race.rs lists, past ones included:
// the calendar (races.json) keeps only upcoming races, which would leave a
// series page with one race in December. Read-only, like the rest of the data.

type SourceEdition = {
  id: string;
  race_key: string;
  name: string;
  date_start: string;
  city?: string | null;
  country: string;
  distances?: RaceDistance[] | null;
  canceled?: boolean;
  website?: string | null;
  series?: { slug: string; title: string }[];
};

const editions = (sources as unknown as { races: SourceEdition[] }).races;

const withoutYear = (name: string) => name.replace(/\s+\b(19|20)\d{2}\b\s*$/, "").trim();

/** The calendar race this edition became, matched by series, date and name. */
function calendarSlug(e: SourceEdition, races: Race[]): string | undefined {
  const name = withoutYear(e.name).toLowerCase();
  return races.find(
    (r) => r.date_start === e.date_start && (r.name.toLowerCase() === name || r.series?.some((s) => e.series?.some((x) => x.slug === s.slug))),
  )?.slug;
}

export async function getAllSeries(): Promise<RaceSeries[]> {
  const { series } = await getRaces();
  return series;
}

export async function getSeriesDetail(slug: string): Promise<SeriesDetail | null> {
  const { races, series } = await getRaces();
  const found = series.find((s) => s.slug === slug);
  if (!found) return null;

  const byKey = new Map<string, SeriesEdition[]>();
  for (const e of editions) {
    if (!e.series?.some((s) => s.slug === slug)) continue;
    const edition: SeriesEdition = {
      id: e.id,
      race_key: e.race_key,
      name: withoutYear(e.name),
      date_start: e.date_start,
      city: e.city ?? undefined,
      country: e.country,
      distances: e.distances ?? [],
      canceled: e.canceled || undefined,
      url: e.website ?? undefined,
      slug: calendarSlug(e, races),
    };
    byKey.set(e.race_key, [...(byKey.get(e.race_key) ?? []), edition]);
  }

  const seriesRaces: SeriesRace[] = [...byKey.entries()].map(([race_key, list]) => {
    const sorted = list.sort((a, b) => b.date_start.localeCompare(a.date_start));
    return { race_key, name: sorted[0].name, editions: sorted };
  });
  // In season order: by the month and day of the latest edition.
  seriesRaces.sort((a, b) => a.editions[0].date_start.slice(5).localeCompare(b.editions[0].date_start.slice(5)));
  return { series: found, races: seriesRaces };
}
