import { LandingNewsletter } from "../../components/landing/LandingNewsletter";
import { Column, Heading, Row, SmartLink, Text } from "@once-ui-system/core";
import { ToolCards } from "../../components/tools/ToolBits";
import { RaceHeader } from "../../components/RaceHeader";
import { RaceExplorer } from "../../components/RaceExplorer";
import { RaceExplorerSkeleton } from "../../components/RaceExplorerSkeleton";
import { RaceCards } from "../../components/RaceCards";
import { ALL_RACES_ID } from "../../lib/anchors";
import { TopBar } from "../../components/TopBar";
import { HomeStats } from "../../components/HomeStats";
import { HomeSeriesStrip } from "../../components/HomeSeriesStrip";
import { getCourseRaces, getHeroCourses, getRaces, getUpcomingRaces } from "../../lib/races";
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
  const courses = await getHeroCourses();
  const courseRaces = await getCourseRaces();

  const countryCount = new Set(races.map((r) => r.country)).size;
  const courseCount = courseRaces.length;

  // 3 nearest upcoming races for the preview strip.
  const upcoming3 = await getUpcomingRaces(3);

  return (
    <>
      <TopBar />
      <RaceHeader
        races={races}
        countries={countryCount}
        crawledAt={crawled_at}
        courses={courses}
      />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingTop: "24" }}>
        <Column maxWidth="l" gap="64" fillWidth s={{ gap: "40" }}>

          {/* 1. Stat tiles */}
          <HomeStats
            raceCount={races.length}
            countryCount={countryCount}
            seriesCount={series.length}
            courseCount={courseCount}
          />

          {/* 2. 3 upcoming race cards — real content, no interaction needed */}
          {upcoming3.length > 0 && (
            <Column as="section" gap="20" fillWidth aria-label={t.sections.nextTitle}>
              <Row fillWidth vertical="center" horizontal="between" gap="16">
                <Column gap="2">
                  <Heading as="h2" textVariant="heading-strong-xl">
                    {t.sections.nextTitle}
                  </Heading>
                </Column>
                <SmartLink href={`#${ALL_RACES_ID}`} suffixIcon="arrowDown">
                  {t.sections.seeAll}
                </SmartLink>
              </Row>
              <RaceCards races={upcoming3} swipe />
            </Column>
          )}

          {/* 3. Series strip */}
          {series.length > 0 && <HomeSeriesStrip series={series} />}

          {/* 4. Free runner tools */}
          <Column as="section" gap="20" fillWidth aria-label={t.tools.homeTitle}>
            <Row fillWidth vertical="end" horizontal="between" gap="16" wrap>
              <Column gap="4">
                <Heading as="h2" textVariant="heading-strong-xl">{t.tools.homeTitle}</Heading>
                <Text textVariant="body-default-m" onBackground="neutral-weak">{t.tools.homeLead}</Text>
              </Column>
              <SmartLink href={localePath(lang, "/tools")} suffixIcon="arrowRight">{t.tools.allTools}</SmartLink>
            </Row>
            <ToolCards />
          </Column>

          {/* 5. Full race explorer */}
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

        </Column>
      </Column>
      <LandingNewsletter />
    </>
  );
}
