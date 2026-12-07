import { LandingNewsletter } from "../../components/landing/LandingNewsletter";
import { Column, Heading, Row, SmartLink } from "@once-ui-system/core";
import { RaceHeader } from "../../components/RaceHeader";
import { RaceExplorer } from "../../components/RaceExplorer";
import { RaceExplorerSkeleton } from "../../components/RaceExplorerSkeleton";
import { ALL_RACES_ID } from "../../components/HomeSections";
import { TopBar } from "../../components/TopBar";
import { HomeStats } from "../../components/HomeStats";
import { HomeSeriesStrip } from "../../components/HomeSeriesStrip";
import { getCourseRaces, getHeroCourse, getRaces } from "../../lib/races";
import { LandingShowcase } from "../../components/landing/LandingSections";
import { Suspense } from "react";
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
  const course = await getHeroCourse();
  const courseRaces = await getCourseRaces();

  // Stats for the tile strip.
  const countryCount = new Set(races.map((r) => r.country)).size;
  const courseCount = courseRaces.length;

  return (
    <>
      <TopBar />
      <RaceHeader
        races={races}
        countries={countryCount}
        crawledAt={crawled_at}
        course={course}
      />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingTop: "24" }}>
        <Column maxWidth="l" gap="64" fillWidth s={{ gap: "40" }}>

          {/* 1. Stat tiles — immediate sense of scale, no interaction needed. */}
          <HomeStats
            raceCount={races.length}
            countryCount={countryCount}
            seriesCount={series.length}
            courseCount={courseCount}
          />

          {/* 2. Series strip — one-click entry for runners following a circuit. */}
          {series.length > 0 && <HomeSeriesStrip series={series} />}

          {/* 3. Full race explorer with filters and view toggle. */}
          <Column as="section" id={ALL_RACES_ID} gap="24" fillWidth style={{ scrollMarginTop: "var(--static-space-80)" }}>
            <Row fillWidth wrap gap="16" vertical="center" horizontal="between">
              <Heading as="h2" textVariant="heading-strong-xl">
                {t.sections.allTitle}
              </Heading>
              <Row gap="16" wrap>
                <SmartLink href={localePath(lang, "/my-races")}>{t.nav.savedRaces}</SmartLink>
              </Row>
            </Row>
            <Suspense fallback={<RaceExplorerSkeleton />}>
              <RaceExplorer races={races} series={series} />
            </Suspense>
          </Column>

          {/* 4. Feature showcase — after the explorer, for runners who want to know more. */}
          <Column as="section" fillWidth gap="24">
            <Heading as="h2" textVariant="heading-strong-xl">{t.landing.runnerFeatureTitle}</Heading>
            <LandingShowcase lang={lang} t={t} />
          </Column>

        </Column>
      </Column>
      <LandingNewsletter />
    </>
  );
}
