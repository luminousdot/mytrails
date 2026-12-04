"use client";

import { Background, Button, Column, Heading, Row, Tag, Text } from "@once-ui-system/core";
import { fill, localePath, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { daysUntil, formatDate, formatNumber } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { ALL_RACES_ID } from "./HomeSections";
import { RaceCover } from "./RaceCover";

/**
 * The home hero, after Once UI's Hero8 block: an announcement pill for the
 * next start, the title and lead, two actions, and a framed photo of the next
 * race with a label pointing at it, over an inverse gradient.
 */
export function RaceHeader({
  races,
  countries,
  crawledAt,
}: {
  races: Race[];
  countries: number;
  crawledAt: string;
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
    <Column as="section" fillWidth horizontal="center" gap="64" paddingTop="l" paddingX="l" borderBottom overflow="hidden" s={{ paddingX: "16", gap: "40" }}>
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
          {next && (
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
                <Row textVariant="code-default-s" gap="8" vertical="center">
                  {next.name} · {formatDate(lang, new Date(next.date_start), { day: "numeric", month: "long" })}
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

      {pictured && (
        <Column fillWidth horizontal="center">
          {/* The label pointing down at the photo (wide screens only). The line
              uses the darker sand, since the solid sand barely shows on chalk. */}
          <Row
            maxWidth="xl"
            position="absolute"
            top="-6rem"
            horizontal="end"
            paddingRight="48"
            gap="24"
            zIndex={1}
            themeSolid="inverse"
            pointerEvents="none"
            s={{ hide: true }}
          >
            <Row width="3rem" height="12rem" borderLeft="brand-strong" borderTop="brand-strong" style={{ borderColor: "var(--brand-on-background-strong)" }}>
              <Row
                position="absolute"
                width="8"
                height="8"
                bottom="0"
                left="0"
                style={{ background: "var(--brand-on-background-strong)", transform: "translateX(-50%) rotate(45deg)" }}
              />
            </Row>
            <Row fit onBackground="brand-strong" textVariant="code-default-l" translateY="-50%">
              {pictured.name}
            </Row>
          </Row>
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
      )}
    </Column>
  );
}
