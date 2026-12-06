import { LandingNewsletter } from "../../components/landing/LandingNewsletter";
import { Column, Heading, Row, SmartLink } from "@once-ui-system/core";
import { RaceHeader } from "../../components/RaceHeader";
import { RaceExplorer } from "../../components/RaceExplorer";
import { ALL_RACES_ID } from "../../components/HomeSections";
import { TopBar } from "../../components/TopBar";
import { getCourseRaces, getHeroCourse, getRaces } from "../../lib/races";
import { CourseRaces } from "../../components/CourseRaces";
import { Suspense } from "react";
import Loading from "./loading";
import type { Metadata } from "next";
import { intlLocale, locales, localePath } from "../../i18n";
import { pageLang } from "../../i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await pageLang(params);
  return {
    description: t.meta.description,
    alternates: { languages: Object.fromEntries(locales.map((l) => [intlLocale[l], `/${l}`])) },
  };
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageLang(params);
  const { races, series, crawled_at } = await getRaces();
  // The hero map: the soonest race whose course we have (Velenje trail for now).
  const course = await getHeroCourse();
  const courseRaces = await getCourseRaces();

  return (
    <>
      <TopBar />
      <RaceHeader
        races={races}
        countries={new Set(races.map((r) => r.country)).size}
        crawledAt={crawled_at}
        course={course}
      />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingTop: "24" }}>
        {/* Kept short on purpose: the next course, then every race. The list's view switch covers cards, map and calendar. */}
        <Column maxWidth="l" gap="80" fillWidth s={{ gap: "32" }}>
          {/* Races with a course map, promoted above the full list. */}
          {/* Wide screens only: phones go straight from the next start to the list. */}
          <Column fillWidth s={{ hide: true }}>
            <CourseRaces races={courseRaces} skip={course?.race.id} />
          </Column>
          {/* Search and filters come first; the season's slices follow. */}
          <Column as="section" id={ALL_RACES_ID} gap="24" fillWidth style={{ scrollMarginTop: "var(--static-space-80)" }}>
            <Row fillWidth wrap gap="16" vertical="center" horizontal="between">
            <Heading as="h2" textVariant="heading-strong-xl">
              {t.sections.allTitle}
            </Heading>
            <Row gap="16" wrap><SmartLink href={localePath(lang, "/series")}>{t.series.nav}</SmartLink><SmartLink href={localePath(lang, "/my-races")}>{t.nav.savedRaces}</SmartLink></Row>
            </Row>
            {/* The explorer reads filters from the address, which needs a Suspense boundary. */}
            <Suspense fallback={<Loading />}>
              <RaceExplorer races={races} series={series} />
            </Suspense>
          </Column>
        </Column>
      </Column>
      <LandingNewsletter />
    </>
  );
}
