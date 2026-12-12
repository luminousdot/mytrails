"use client";

import {
  Background,
  Button,
  Card,
  Column,
  Heading,
  Row,
  Tag,
  Text,
} from "@once-ui-system/core";
import { fill, localePath, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { daysUntil, formatDate, formatNumber, place } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { ALL_RACES_ID } from "../lib/anchors";
import { RaceMap } from "./RaceMap";

/**
 * Home hero — Hero14 layout:
 *   announce badge → h1 → lead → CTAs → map of every upcoming race
 *
 * Phones get the compact header instead. (The race list | course map
 * SplitView is gone; HeroMap still has it if it comes back.)
 */
export function RaceHeader({
  races,
  countries,
}: {
  races: Race[];
  countries: number;
  crawledAt?: string;
}) {
  const { lang, t } = useI18n();
  const upcoming = races.filter((r) => daysUntil(r.date_start) >= 0);
  const next = upcoming[0];
  const days = next ? daysUntil(next.date_start) : null;

  // ── announce badge text ──────────────────────────────────────────────────
  // When there is a next race: "<name> · <date>" (the small tag already says "Next")
  // Otherwise: race count + country count
  const badgeText = next
    ? `${next.name} · ${formatDate(lang, new Date(next.date_start), { day: "numeric", month: "short" })}`
    : fill(t.home.lead, {
        races: formatNumber(races.length, lang),
        countries: plural(lang, countries, t.home.countries),
      });

  return (
    <>
      {/* ── Phone compact header (hidden above s breakpoint) ───────────── */}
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
        <Row gap="8" fillWidth>
          <Button size="m" flex={1} href={`#${ALL_RACES_ID}`} prefixIcon="list">
            {t.home.browse}
          </Button>
          <Button size="m" flex={1} variant="secondary" href={`${localePath(lang, "/")}?view=map#${ALL_RACES_ID}`} prefixIcon="map">
            {t.filters.map}
          </Button>
        </Row>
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
                <Tag size="s" tone="brand">{t.home.nextBadge}</Tag>
                <Text textVariant="label-default-s" onBackground="brand-weak">
                  {days === 0 ? t.common.today : days === 1 ? t.common.tomorrow : plural(lang, days ?? 0, t.common.inDays)}
                </Text>
              </Row>
              <Text textVariant="heading-strong-s" wrap="balance">{next.name}</Text>
              <Text textVariant="body-default-xs" onBackground="neutral-weak" truncate>
                {place(next, lang)}
              </Text>
            </Column>
          </Card>
        )}
      </Column>

      {/* ── Hero14 desktop/tablet layout ──────────────────────────────── */}
      <Column
        as="section"
        fillWidth
        horizontal="center"
        paddingX="24"
        paddingTop="xl"
        paddingBottom="l"
        gap="32"
        borderBottom
        overflow="hidden"
        s={{ hide: true }}
        position="relative"
      >
        {/* Background gradient — brand glow from the top */}
        <Background
          position="absolute"
          top="0"
          left="0"
          pointerEvents="none"
          gradient={{
            display: true,
            colorStart: "brand-alpha-weak",
            colorEnd: "static-transparent",
            x: "20%",
            y: "0%",
            width: "80%",
            height: "60%",
          }}
        />

        {/* Same grid as the page content below: maxWidth "l" inside 24px side padding. */}
        <Column maxWidth="l" gap="32" fillWidth>
          {/* ── Badge + headline + lead + CTAs ── */}
          <Column maxWidth="l" gap="20" horizontal="start">
            {/* Announce badge */}
            <Tag
              variant="announce"
              background="overlay"
              paddingLeft="8"
              paddingRight="16"
              paddingY="8"
              border="brand-alpha-medium"
              href={next ? localePath(lang, `/races/${next.slug}`) : undefined}
            >
              <Row vertical="center" gap="8">
                <Tag themeBorder="rounded" size="s" tone="brand">
                  {t.home.nextBadge}
                </Tag>
                <Text textVariant="label-default-s">{badgeText}</Text>
              </Row>
            </Tag>

            {/* h1 */}
            <Heading
              as="h1"
              textVariant="display-strong-l"
              wrap="balance"
            >
              {t.home.title}
            </Heading>

            {/* Lead */}
            <Column maxWidth="40rem">
              <Text
                textVariant="body-default-l"
                onBackground="neutral-medium"
                wrap="pretty"
              >
                {fill(t.home.lead, {
                  races: formatNumber(races.length, lang),
                  countries: plural(lang, countries, t.home.countries),
                })}
              </Text>
            </Column>

            {/* CTAs */}
            <Row gap="12" vertical="center" paddingTop="8">
              <Button size="l" href={`#${ALL_RACES_ID}`} arrowIcon>
                {t.home.browse}
              </Button>
              <Button size="l" variant="secondary" href={localePath(lang, "/organizers")}>
                {t.nav.organizers}
              </Button>
            </Row>
          </Column>

          {/* ── Every upcoming race on one map of Southeast Europe, at the hero's size ── */}
          <Column fillWidth radius="l" overflow="hidden" style={{ height: "520px" }}>
            <RaceMap races={upcoming} hero openRace={next} />
          </Column>
        </Column>
      </Column>
    </>
  );
}
