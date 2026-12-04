import { Breadcrumbs, Button, Column, Heading, Media, Row, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RaceCards } from "../../../../components/RaceCards";
import { SeriesRaces, SeriesSeasons } from "../../../../components/SeriesRaces";
import { TopBar } from "../../../../components/TopBar";
import { seriesName } from "../../../../lib/race-utils";
import { getRaces } from "../../../../lib/races";
import { getAllSeries, getSeriesDetail } from "../../../../lib/series";
import { fill, getDictionary, hasLocale, localePath, locales, plural, type Locale } from "../../../../i18n";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateStaticParams() {
  const series = await getAllSeries();
  return locales.flatMap((lang) => series.map((s) => ({ lang, slug: s.slug })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug } = await params;
  const detail = await getSeriesDetail(slug);
  if (!detail || !hasLocale(lang)) return {};
  const name = seriesName(detail.series.title);
  const t = getDictionary(lang).series;
  return { title: name.long === name.short ? name.long : `${name.short} · ${name.long}`, description: fill(t.metaDescription, { name: name.long, n: detail.races.length }) };
}

export default async function SeriesPage({ params }: { params: Params }) {
  const { lang: rawLang, slug } = await params;
  const detail = await getSeriesDetail(slug);
  if (!detail || !hasLocale(rawLang)) notFound();
  const lang: Locale = rawLang;
  const t = getDictionary(lang);
  const s = t.series;
  const { series, races } = detail;
  const name = seriesName(series.title);
  const { races: calendar } = await getRaces();
  const upcoming = calendar.filter((r) => r.series?.some((x) => x.slug === slug));

  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80">
        <Column maxWidth="l" gap="48" fillWidth>
          <Breadcrumbs
            items={[
              { label: t.common.allRaces, href: localePath(lang, "/"), prefixIcon: "chevronLeft" },
              { label: s.title, href: localePath(lang, "/series") },
              { label: name.short },
            ]}
          />

          <Row gap="24" vertical="center" s={{ direction: "column", vertical: "start" }}>
            {series.logo_url && (
              <Column
                width="96px"
                height="96px"
                radius="l"
                border
                overflow="hidden"
                padding="8"
                // Series logos are drawn for a light background, so they sit on a white plate in dark mode too.
                style={{ backgroundColor: "white" }}
                horizontal="center"
                vertical="center"
              >
                <Media src={series.logo_url} alt={fill(s.logoAlt, { name: name.long })} aspectRatio="1 / 1" objectFit="contain" unoptimized />
              </Column>
            )}
            <Column gap="8" flex={1}>
              <Heading as="h1" textVariant="display-strong-s" wrap="balance">
                {name.long}
              </Heading>
              <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">
                {fill(s.lead, { short: name.short, races: plural(lang, races.length, t.common.races) })}
              </Text>
            </Column>
            {series.url && (
              <Button variant="secondary" suffixIcon="arrowUpRight" href={series.url}>
                {t.race.seriesOnSite}
              </Button>
            )}
          </Row>

          <Column as="section" gap="16" aria-label={s.racesTitle}>
            <Column gap="4">
              <Heading as="h2" textVariant="display-strong-xs">
                {s.racesTitle}
              </Heading>
              <Text textVariant="body-default-m" onBackground="neutral-weak" wrap="pretty">
                {s.racesLead}
              </Text>
            </Column>
            <SeriesRaces races={races} />
          </Column>

          {upcoming.length > 0 && (
            <Column as="section" gap="16" aria-label={s.calendarTitle}>
              <Heading as="h2" textVariant="display-strong-xs">
                {s.calendarTitle}
              </Heading>
              <RaceCards races={upcoming} />
            </Column>
          )}

          <Column as="section" gap="16" aria-label={s.pastTitle}>
            <Heading as="h2" textVariant="display-strong-xs">
              {s.pastTitle}
            </Heading>
            <SeriesSeasons races={races} />
          </Column>

          <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
            {s.source}
          </Text>
        </Column>
      </Column>
    </>
  );
}
