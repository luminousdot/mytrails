import { Column, Row, Tag, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { TopBar } from "../../../components/TopBar";
import { FeaturedHero, RaceRow } from "../../../components/streaming/FeaturedHero";
import { RaceBrowse } from "../../../components/streaming/RaceBrowse";
import { SeriesSpotlight, type Spotlight } from "../../../components/streaming/SeriesSpotlight";
import { localePath } from "../../../i18n";
import { pageLang } from "../../../i18n/server";
import { daysUntil } from "../../../lib/race-utils";
import { getCourseRaces, getRaces, getUpcomingRaces } from "../../../lib/races";
import { PUBLISHED_TAG } from "../../../lib/organizer";
import { placePhoto } from "../../../lib/place-photos";
import type { Race } from "../../../lib/types";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  // A trial layout: reachable by link, kept out of search.
  return { title: t.streamLab.title, robots: { index: false, follow: false } };
}

/**
 * A test home page built from Once UI's streaming blocks:
 * Streaming 1 → featured hero and race rows, Streaming 2 → series,
 * Streaming 3 → saved races, a filterable card grid and a sticky bar.
 */
/** What the layout shows, worked out once an hour since "upcoming" depends on today. */
async function getLayoutData() {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLISHED_TAG);
  const { series } = await getRaces();
  const upcoming = await getUpcomingRaces(500);
  const courseRaces = await getCourseRaces();

  // Featured: races that can fill a hero well, a drawn course or a good
  // photo of the place. Official race visuals are too small for it.
  const strong = upcoming.filter((r) => (r.track && r.track.length > 1) || placePhoto(r));
  const featured = [...strong, ...upcoming.filter((r) => !strong.includes(r))].slice(0, 5);

  const soon = upcoming.filter((r) => daysUntil(r.date_start) <= 30);
  const courses = courseRaces.filter((r) => daysUntil(r.date_end ?? r.date_start) >= 0);
  const later = upcoming.filter((r) => daysUntil(r.date_start) > 30).slice(0, 16);

  // Series with races still to come, the busiest first.
  const bySeries = new Map<string, Race[]>();
  for (const race of upcoming) {
    for (const x of race.series ?? []) bySeries.set(x.slug, [...(bySeries.get(x.slug) ?? []), race]);
  }
  const spotlights: Spotlight[] = series
    .filter((x) => bySeries.has(x.slug))
    .map((x) => ({ series: x, races: bySeries.get(x.slug)! }))
    .sort((a, b) => b.races.length - a.races.length)
    .slice(0, 4);

  return { featured, soon, courses, later, spotlights, series, upcoming };
}

export default async function HomeTest({ params }: Props) {
  const { lang, t } = await pageLang(params);
  const s = t.streamLab;
  const { featured, soon, courses, later, spotlights, series, upcoming } = await getLayoutData();

  return (
    <>
      <TopBar />
      <FeaturedHero races={featured} />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="40" paddingBottom="80">
        <Column maxWidth="l" gap="64" s={{ gap: "40" }}>
          <Row fillWidth gap="12" padding="12" paddingX="16" radius="l" background="neutral-alpha-weak" vertical="center" wrap>
            <Tag size="s">{s.badge}</Tag>
            <Text textVariant="body-default-s" onBackground="neutral-weak">
              {s.badgeLead}
            </Text>
          </Row>

          <RaceRow title={s.soonTitle} races={soon} href={localePath(lang, "/calendar")} linkLabel={t.sections.seeAll} />
          <RaceRow title={s.coursesTitle} races={courses} />

          {spotlights.length > 0 && <SeriesSpotlight spotlights={spotlights} allSeries={series} />}

          <RaceRow title={s.laterTitle} races={later} />

          <RaceBrowse races={upcoming} />
        </Column>
      </Column>
    </>
  );
}
