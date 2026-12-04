"use client";

import { Background, Button, Card, Column, Heading, Row, Tag, Text } from "@once-ui-system/core";
import { fill, localePath, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { daysUntil, formatDate, formatNumber, place } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { ALL_RACES_ID } from "./HomeSections";
import type { RoutePoint } from "../lib/climbs";
import { HeroCourseMap } from "./HeroCourseMap";
import { RaceCover } from "./RaceCover";

/**
 * The home hero, after Once UI's Hero8 block: an announcement pill for the
 * next start, the title and lead, two actions, and a framed map of the next
 * race we have a course for (a photo when there is none), over an inverse
 * gradient.
 */
export function RaceHeader({
  races,
  countries,
  crawledAt,
  course,
}: {
  races: Race[];
  countries: number;
  crawledAt: string;
  /** A race with its course, shown as a map in place of the photo. */
  course?: { race: Race; route: RoutePoint[]; points: [number, number][] } | null;
}) {
  const { lang, t } = useI18n();
  const upcoming = races.filter((r) => daysUntil(r.date_start) >= 0);
  const next = upcoming[0];
  // The photo: the next race that has one; the drawn cover stands in otherwise.
  const pictured = upcoming.find((r) => r.cover) ?? next;
  const days = next ? daysUntil(next.date_start) : null;
  const nextLine =
    days === null
      ? t.home.noNext
      : days === 0
        ? fill(t.home.nextToday, { name: next?.name ?? "" })
        : plural(lang, days, t.home.nextIn);

  return (
    <>
      {/* Phones: a short title and the next start as one card. The big hero and its map are for wide screens. */}
      <Column as="section" fillWidth hide s={{ hide: false }} paddingX="16" paddingTop="20" gap="16">
        <Column gap="4">
          <Heading as="h1" textVariant="heading-strong-l" wrap="balance">
            {t.home.title}
          </Heading>
          <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
            {fill(t.home.lead, {
              races: formatNumber(races.length, lang),
              countries: plural(lang, countries, t.home.countries),
            })}
          </Text>
        </Column>
        {next && (
          <Card href={localePath(lang, `/races/${next.slug}`)} radius="l" padding="12" gap="16" vertical="center" fillWidth>
            <Column width="56px" paddingY="8" radius="m" background="brand-alpha-weak" horizontal="center" gap="2" style={{ flexShrink: 0 }} aria-hidden>
              <Text textVariant="heading-strong-l" onBackground="brand-strong">
                {formatDate(lang, new Date(next.date_start), { day: "numeric" })}
              </Text>
              <Text textVariant="label-default-s" onBackground="brand-medium">
                {formatDate(lang, new Date(next.date_start), { month: "short" })}
              </Text>
            </Column>
            <Column flex={1} minWidth="0" gap="4">
              <Row gap="8" vertical="center">
                <Tag size="s" tone="brand">
                  {t.home.nextBadge}
                </Tag>
                <Text textVariant="label-default-s" onBackground="brand-weak">
                  {days === 0 ? t.common.today : days === 1 ? t.common.tomorrow : plural(lang, days ?? 0, t.common.inDays)}
                </Text>
              </Row>
              <Text textVariant="heading-strong-s" wrap="balance">
                {next.name}
              </Text>
              <Text textVariant="body-default-xs" onBackground="neutral-weak" truncate>
                {place(next, lang)}
              </Text>
            </Column>
          </Card>
        )}
      </Column>

    <Column as="section" fillWidth horizontal="center" gap="40" paddingTop="l" paddingX="l" borderBottom overflow="hidden" s={{ hide: true }}>
      <Background
        themeSolid="inverse"
        position="absolute"
        top="0"
        left="0"
        pointerEvents="none"
        gradient={{ display: true, colorStart: "brand-solid-medium", y: "80%", width: "40%", height: "64%" }}
      />
      <Column maxWidth="xl" horizontal="center">
        <Column maxWidth="l" gap="24" paddingX="s" paddingBottom="l" paddingTop="m" s={{ paddingX: "0", paddingBottom: "8" }}>
          {/* The map below already names the next course; the pill stands in when there is none. */}
          {next && !course && (
            <Tag
              variant="announce"
              background="overlay"
              paddingLeft="8"
              paddingRight="16"
              border="brand-alpha-medium"
              paddingY="8"
              href={localePath(lang, `/races/${next.slug}`)}
            >
              <Row vertical="center" gap="8">
                <Tag themeBorder="rounded" size="s" tone="brand">
                  {t.home.nextBadge}
                </Tag>
                <Row textVariant="label-default-s" gap="8" vertical="center">
                  {next.name} · {formatDate(lang, new Date(next.date_start), { day: "numeric", month: "short" })}
                </Row>
              </Row>
            </Tag>
          )}
          <Heading as="h1" textVariant="display-default-l" marginTop="8" wrap="balance">
            {t.home.title}
          </Heading>
          <Column maxWidth="40rem">
            <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">
              {fill(t.home.lead, {
                races: formatNumber(races.length, lang),
                countries: plural(lang, countries, t.home.countries),
                next: nextLine,
                date: formatDate(lang, new Date(crawledAt), { day: "numeric", month: "long", year: "numeric" }),
              })}
            </Text>
          </Column>
          <Row gap="16" vertical="center" paddingTop="16" paddingLeft="8" s={{ paddingLeft: "0" }}>
            <Button rounded href={`#${ALL_RACES_ID}`}>
              {t.home.browse}
            </Button>
            <Button rounded variant="secondary" href={localePath(lang, "/series")}>
              {t.series.nav}
            </Button>
          </Row>
        </Column>
        <Row hide s={{ hide: false }} height="4rem" />
      </Column>

      {course ? (
        // The course of the next race we have a track for, with its climbs.
        <Column fillWidth horizontal="center">
          <Row
            maxWidth="xl"
            fillWidth
            topRadius="l"
            borderTop
            borderX
            overflow="hidden"
            background="page"
            aspectRatio="21 / 9"
            s={{ height: "28rem" }}
          >
            <HeroCourseMap race={course.race} route={course.route} points={course.points} />
          </Row>
        </Column>
      ) : (
        pictured && (
          <Column fillWidth horizontal="center">
            <Row
              as="a"
              href={localePath(lang, `/races/${pictured.slug}`)}
              aria-label={pictured.name}
              maxWidth="xl"
              fillWidth
              topRadius="l"
              borderTop
              borderX
              themeSolid="inverse"
              overflow="hidden"
              background="page"
              aspectRatio="21 / 9"
              s={{ height: "16rem" }}
            >
              <RaceCover race={pictured} />
            </Row>
          </Column>
        )
      )}
    </Column>
    </>
  );
}
