import {Breadcrumbs, Button, Column, Grid, Heading, Icon, Media, Row, Text } from "@once-ui-system/core";
import { BucketTag, ItraTag } from "../../../../components/RaceTags";
import { Hint } from "../../../../components/Hint";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ElevationProfile } from "../../../../components/ElevationProfile";
import { FuelPlan } from "../../../../components/FuelPlan";
import { RaceCards } from "../../../../components/RaceCards";
import { SaveShare } from "../../../../components/RaceMapHeader";
import { RaceCover } from "../../../../components/RaceCover";
import { StartsIn } from "../../../../components/StartsIn";
import { RaceLocationMap } from "../../../../components/RaceLocationMap";
import { CourseComparison, RaceCountdown, RaceFaq } from "../../../../components/RaceDetailsBlocks";
import { RegistrationCTA } from "../../../../components/RegistrationCTA";
import { ReportError } from "../../../../components/ReportError";
import { TopBar } from "../../../../components/TopBar";
import { SectionNav, type NavSection } from "../../../../components/SectionNav";
import { Background2 } from "../../../../components/tools/Background2";

/** Sections stop below the sticky header when the side nav jumps to them. */
const ANCHOR = { scrollMarginTop: "5rem" };
import {
  bucketOf, directionsUrl, firstStart, formatDates, formatGain, countryName, formatKm, formatNumber, longest, place, seriesName, toDate } from "../../../../lib/race-utils";
import { getProfile, getRace, getRaces, getRoute } from "../../../../lib/races";
import { RaceMapView } from "../../../../components/RaceMapView";
import { fill, getDictionary, hasLocale, localePath, locales, plural, type Locale } from "../../../../i18n";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateStaticParams() {
  const { races } = await getRaces();
  return locales.flatMap((lang) => races.map((r) => ({ lang, slug: r.slug })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug } = await params;
  const race = await getRace(slug);
  if (!race || !hasLocale(lang)) return {};
  return { title: race.name, description: `${formatDates(race, lang, true)} · ${place(race, lang)}` };
}

export default async function RacePage({ params }: { params: Params }) {
  const { lang: rawLang, slug } = await params;
  const race = await getRace(slug);
  if (!race || !hasLocale(rawLang)) notFound();
  const lang: Locale = rawLang;
  const t = getDictionary(lang);
  const r = t.race;

  const points = race.profile ? await getProfile(race.id) : null;
  // A race with a GPX course gets the map-first page; the rest keep this one.
  const route = points ? await getRoute(race.id) : null;
  if (points && route) return <RaceMapView race={race} points={points} route={route} />;

  const { races, series } = await getRaces();
  const raceSeries = (race.series ?? []).map((rs) => series.find((s) => s.slug === rs.slug) ?? { ...rs, url: "" });
  const top = longest(race);
  const start = toDate(race.date_start);
  const firstAt = firstStart(race);
  const when = firstAt ? `${formatDates(race, lang, true)}, ${fill(r.firstStart, { time: firstAt })}` : formatDates(race, lang, true);
  const sameMonth = races
    .filter((r) => {
      const d = toDate(r.date_start);
      return r.id !== race.id && d.getFullYear() === start.getFullYear() && d.getMonth() === start.getMonth();
    })
    .slice(0, 3);

  const sections: NavSection[] = [
    { id: "overview", label: r.overview, icon: "info" },
    { id: "distances", label: r.distancesNav, icon: "mountains" },
    { id: "where", label: r.where, icon: "mapPin" },
    { id: "profile", label: r.profile, icon: "trend" },
    { id: "fuel", label: t.fuel.title, icon: "food" },
    { id: "faq", label: t.raceBlocks.faq, icon: "list" },
    ...(race.photos?.length ? [{ id: "photos", label: r.photos, icon: "eye" as const }] : []),
    ...(sameMonth.length > 0 ? [{ id: "same-month", label: r.sameMonth, icon: "calendar" as const }] : []),
  ];

  return (
    <>
      <TopBar />
      <Column as="main" id="main" position="relative" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingX: "16", paddingTop: "20", paddingBottom: "48" }}>
        <Background2 style={{ height: "48rem", zIndex: 0 }} />
        <Row fillWidth horizontal="center" gap="48" position="relative" zIndex={1}>
        <Column as="aside" style={{ width: "14rem", flexShrink: 0 }} position="sticky" top="80" fitHeight paddingTop="4" m={{ hide: true }}>
          <SectionNav title={r.onThisPage} sections={sections} />
        </Column>
        <Column maxWidth="44rem" fillWidth gap="40" s={{ gap: "24" }}>
          {/* Only a real photo earns the banner; without one, the "Where" map below shows the place. */}
          {race.cover && (
            <Column radius="l" overflow="hidden" height="22rem" s={{ height: "14rem" }}>
              <RaceCover race={race} />
            </Column>
          )}

          <Breadcrumbs
            items={[
              { label: t.common.allRaces, href: localePath(lang, "/"), prefixIcon: "chevronLeft" },
              { label: countryName(race.country, lang) },
              { label: race.name },
            ]}
          />

          <Row gap="24" vertical="end" horizontal="between" s={{ direction: "column", horizontal: "start", gap: "16" }}>
            <Column gap="12">
              <Heading as="h1" textVariant="display-strong-s" wrap="balance">
                {race.name}
              </Heading>
              <Text textVariant="body-default-l" onBackground="neutral-medium">
                {when} · {place(race, lang)}
              </Text>
            </Column>
            <Row hide s={{ hide: false }} gap="8" vertical="center" fillWidth>
              <Row flex={1} minWidth="0">
                <RegistrationCTA race={race} compact />
              </Row>
              <SaveShare race={race} />
            </Row>
          </Row>

          {raceSeries.map((s) => (
            <Row
              key={s.slug}
              background="accent-alpha-weak"
              border="accent-alpha-medium"
              radius="l"
              paddingX="20"
              paddingY="16"
              gap="16"
              vertical="center"
              horizontal="between"
              s={{ direction: "column", horizontal: "start" }}
            >
              <Column gap="4">
                <Text textVariant="label-default-s" onBackground="accent-medium">
                  {r.partOfSeries}
                </Text>
                <Text textVariant="heading-strong-m">
                  {seriesName(s.title).short} · {seriesName(s.title).long}
                </Text>
              </Column>
              <Row gap="8" wrap>
                <Button variant="secondary" size="s" href={localePath(lang, `/series/${s.slug}`)} prefixIcon="list">
                  {fill(r.allSeriesRaces, { series: seriesName(s.title).short })}
                </Button>
                {s.url && (
                  <Button variant="tertiary" size="s" suffixIcon="arrowUpRight" href={s.url}>
                    {r.seriesOnSite}
                  </Button>
                )}
              </Row>
            </Row>
          ))}

          <Column as="section" id="overview" aria-label={r.overview} fillWidth gap="24" style={ANCHOR}>
              <Grid columns="4" gap="12" m={{ columns: "2" }}>
                <Stat label={r.starts} value={<Column gap="8"><StartsIn date={race.date_start} /><RaceCountdown date={race.date_start} /></Column>} />
                <Stat label={r.longestDistance} value={formatKm(top?.distance_km, lang)} />
                <Stat label={t.common.climb} hint={t.hints.climb} value={formatGain(top?.elevation_gain_m, lang)} />
                <Stat label={r.itraPoints} hint={t.hints.itra} value={race.itra_points ? String(race.itra_points) : "–"} />
              </Grid>

              <Column gap="12">
                {race.description && (
                  <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">
                    {race.description}
                  </Text>
                )}
                <Column as="section" aria-label={r.info} background="surface" border radius="l">
                  <Row fillWidth paddingX="12" paddingY="8" gap="12" vertical="center" wrap horizontal="between" s={{ padding: "12", gap: "8" }}>
                    <Row gap="8" vertical="center" wrap>
                      <Button variant="secondary" size="m" prefixIcon="map" suffixIcon="arrowUpRight" href={directionsUrl(race)}>
                        {r.directions}
                      </Button>
                      <Button variant="secondary" size="m" prefixIcon="calendar" href={localePath(lang, `/races/${race.slug}/calendar.ics`)}>
                        {r.addToCalendar}
                      </Button>
                      {race.itra_url && (
                        <Button variant="secondary" size="m" suffixIcon="arrowUpRight" href={race.itra_url}>
                          ITRA
                        </Button>
                      )}
                      {race.website && race.website !== race.registration_url && (
                        <Button variant="secondary" size="m" suffixIcon="arrowUpRight" href={race.website}>
                          {r.website}
                        </Button>
                      )}
                    </Row>
                    <Row gap="8" vertical="center" s={{ hide: true }}>
                      <RegistrationCTA race={race} />
                      <SaveShare race={race} />
                    </Row>
                  </Row>
                </Column>
                <Row>
                  <ReportError slug={race.slug} raceName={race.name} />
                </Row>
              </Column>
          </Column>

              <Column as="section" id="distances" gap="12" style={ANCHOR}>
                <Heading as="h2" textVariant="display-strong-xs">
                  {plural(lang, race.distances.length, r.distancesTitle)}
                </Heading>
                <Column as="ul" background="surface" border radius="l">
                  {race.distances.map((d, i) => {
                    const bucket = bucketOf(d.distance_km);
                    return (
                      <Row
                        as="li"
                        key={`${d.name}-${i}`}
                        borderTop={i > 0}
                        paddingX="16"
                        paddingY="16"
                        gap="12"
                        vertical="center"
                        horizontal="between"
                        s={{ direction: "column", vertical: "start", gap: "8" }}
                      >
                        <Column gap="4" flex={1} minWidth="0">
                          <Text textVariant="label-strong-m">{d.name ?? formatKm(d.distance_km, lang)}</Text>
                          <Text textVariant="body-default-s" onBackground="neutral-weak">
                            {formatKm(d.distance_km, lang)} · {formatGain(d.elevation_gain_m, lang)}
                            {d.time_limit_hours ? ` · ${fill(r.cutoff, { n: formatNumber(d.time_limit_hours, lang, 1) })}` : ""}
                            {d.start_time ? ` · ${fill(r.startsAt, { time: d.start_time })}` : ""}
                          </Text>
                          {d.aid_stations && d.aid_stations.length > 0 && (
                            <Text textVariant="body-default-s" onBackground="neutral-weak" data-tabular>
                              {fill(r.aid, { list: d.aid_stations.map((a) => `${a.name} (km ${formatNumber(a.km, lang, 1)})`).join(", ") })}
                            </Text>
                          )}
                        </Column>
                        <Row gap="8" vertical="center" wrap horizontal="end" s={{ horizontal: "start" }}>
                          <BucketTag bucket={bucket} />
                          {d.itra_points != null && d.itra_points > 0 && (
                            <ItraTag points={d.itra_points} />
                          )}
                        </Row>
                      </Row>
                    );
                  })}
                </Column>
                <CourseComparison distances={race.distances} />
              </Column>

              <Column as="section" id="where" gap="12" style={ANCHOR}>
                <Heading as="h2" textVariant="display-strong-xs">
                  {r.where}
                </Heading>
                <RaceLocationMap race={race} />
                <Text textVariant="body-default-s" onBackground="neutral-weak">
                  {fill(r.startArea, {
                    place: place(race, lang),
                    sources: (race.sources ?? [race.source]).map((x) => (x === "organiser" ? r.sourceOrganizer : x)).join(r.and),
                  })}
                </Text>
              </Column>

              <Column as="section" id="profile" gap="12" style={ANCHOR}>
                <Heading as="h2" textVariant="display-strong-xs">
                  {r.profile}
                </Heading>
                {race.profile && points ? (
                  <ElevationProfile points={points} profile={race.profile} />
                ) : (
                  <Row background="surface" border radius="l" padding="20" gap="12" vertical="center">
                    <Icon name="trend" onBackground="neutral-weak" />
                    <Text textVariant="body-default-m" onBackground="neutral-weak" wrap="pretty">
                      {r.profileComing}
                    </Text>
                  </Row>
                )}
              </Column>

              <Column as="section" id="fuel" style={ANCHOR}>
                <FuelPlan race={race} />
              </Column>

              <Column as="section" id="faq" style={ANCHOR}>
                <RaceFaq />
              </Column>

              {race.photos && race.photos.length > 0 && (
                <Column as="section" id="photos" gap="12" style={ANCHOR}>
                  <Heading as="h2" textVariant="display-strong-xs">
                    {r.photos}
                  </Heading>
                  <Grid columns="3" gap="12" s={{ columns: "2" }}>
                    {race.photos.map((src, i) => (
                      <Column key={src} radius="m" overflow="hidden" border>
                        <Media src={src} alt={fill(r.photoAlt, { name: race.name, n: i + 2 })} aspectRatio="4 / 3" enlarge unoptimized />
                      </Column>
                    ))}
                  </Grid>
                </Column>
              )}

              {race.organizer ? (
                <Row gap="8" vertical="center">
                  <Icon name="checkCircle" onBackground="success-medium" />
                  <Text textVariant="body-default-s" onBackground="neutral-medium">
                    {fill(r.fromOrganizer, { name: race.organizer.name })}
                  </Text>
                </Row>
              ) : (
                <Row
                  border
                  radius="l"
                  paddingX="20"
                  paddingY="16"
                  gap="16"
                  vertical="center"
                  horizontal="between"
                  s={{ direction: "column", horizontal: "start" }}
                >
                  <Column gap="2">
                    <Text textVariant="label-strong-m">{r.claimTitle}</Text>
                    <Text textVariant="body-default-s" onBackground="neutral-weak">
                      {r.claimText}
                    </Text>
                  </Column>
                  <Button href={localePath(lang, `/organizers/claim/${race.slug}`)} variant="secondary" size="m">
                    {r.claimButton}
                  </Button>
                </Row>
              )}

          {sameMonth.length > 0 && (
            <Column as="section" id="same-month" gap="16" paddingTop="24" style={ANCHOR}>
              <Heading as="h2" textVariant="display-strong-xs">
                {r.sameMonth}
              </Heading>
              <RaceCards races={sameMonth} swipe />
            </Column>
          )}
        </Column>
        </Row>
      </Column>
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  const text = (
    <Text textVariant="label-default-s" onBackground="neutral-weak">
      {label}
    </Text>
  );
  return (
    <Column background="surface" border radius="l" padding="16" gap="4">
      {hint ? <Hint text={hint}>{text}</Hint> : text}
      {typeof value === "string" ? <Text textVariant="heading-strong-l">{value}</Text> : value}
    </Column>
  );
}
