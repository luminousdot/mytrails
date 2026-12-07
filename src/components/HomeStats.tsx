"use client";

import { StatTile, StatTiles } from "@once-ui-system/core";
import { plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";

/**
 * A strip of four key figures at the top of the home page, below the hero.
 * Gives runners an immediate sense of scale before they touch any filter.
 * Values come from the server and are static until the page revalidates.
 */
export function HomeStats({
  raceCount,
  countryCount,
  seriesCount,
  courseCount,
}: {
  raceCount: number;
  countryCount: number;
  seriesCount: number;
  courseCount: number;
}) {
  const { lang, t } = useI18n();
  const l = t.landing;

  return (
    <StatTiles columns={4}>
      <StatTile
        size="s"
        label={plural(lang, raceCount, l.statRaces)}
        value={raceCount}
        icon="calendar"
      />
      <StatTile
        size="s"
        label={plural(lang, countryCount, l.statCountries)}
        value={countryCount}
        icon="globe"
      />
      <StatTile
        size="s"
        label={plural(lang, seriesCount, l.statSeries)}
        value={seriesCount}
        icon="trophy"
        href={`/${lang}/series`}
      />
      <StatTile
        size="s"
        label={plural(lang, courseCount, l.statCourses)}
        value={courseCount}
        icon="mountains"
      />
    </StatTiles>
  );
}
