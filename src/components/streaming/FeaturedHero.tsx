"use client";

import { Button, Carousel, Column, Fade, Heading, Row, Scroller, Tag, Text } from "@once-ui-system/core";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatDates, place } from "../../lib/race-utils";
import type { Race } from "../../lib/types";
import { RaceCover } from "../RaceCover";
import { StartsIn } from "../StartsIn";
import { courseLine, RaceTile, SaveButton } from "./RaceTile";

/**
 * Streaming 1, as race content: a full-width hero that cycles through the
 * featured races, each with its cover, date, course and actions.
 */
export function FeaturedHero({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const s = t.streamLab;
  if (races.length === 0) return null;

  return (
    <Row fillWidth style={{ height: "72vh", minHeight: "30rem", maxHeight: "48rem" }}>
      <Carousel
        stretch
        radius="none"
        controls={false}
        indicator="line"
        play={{ auto: true, interval: 9000, controls: false, progress: false }}
        items={races.map((race) => ({
          alt: race.name,
          slide: (
            <Column fill>
              <Column fill position="absolute" top="0" left="0">
                <RaceCover race={race} wide />
              </Column>
              <Fade fillWidth position="absolute" bottom="0" left="0" to="top" height="32rem" pointerEvents="none" />
              <Column
                fill
               
                vertical="end"
                horizontal="center"
                paddingX="24"
                paddingBottom="64"
              >
                <Column maxWidth="l" gap="16">
                  <Row gap="8" vertical="center">
                    <Tag size="s" tone="brand">{s.featured}</Tag>
                    <StartsIn date={race.date_start} size="s" />
                  </Row>
                  <Heading as="h2" textVariant="display-strong-m" wrap="balance" style={{ maxWidth: "48rem" }}>
                    {race.name}
                  </Heading>
                  <Text textVariant="heading-default-l" onBackground="neutral-medium" suppressHydrationWarning>
                    {[formatDates(race, lang, true), place(race, lang), courseLine(race, lang)].filter(Boolean).join(" · ")}
                  </Text>
                  <Row gap="8" paddingTop="8" vertical="center" s={{ direction: "column", horizontal: "start" }}>
                    <Button size="l" href={localePath(lang, `/races/${race.slug}`)} suffixIcon="arrowRight">
                      {s.details}
                    </Button>
                    {race.registration_url && (
                      <Button size="l" variant="secondary" href={race.registration_url} suffixIcon="arrowUpRight">
                        {s.register}
                      </Button>
                    )}
                    <SaveButton race={race} size="l" />
                  </Row>
                </Column>
              </Column>
            </Column>
          ),
        }))}
      />
    </Row>
  );
}

/** Streaming 1's feed rows: a heading and a scrolling row of race tiles. */
export function RaceRow({ title, races, href, linkLabel }: { title: string; races: Race[]; href?: string; linkLabel?: string }) {
  if (races.length === 0) return null;
  return (
    <Column as="section" fillWidth gap="16" aria-label={title}>
      <Row fillWidth horizontal="between" vertical="center" gap="16">
        <Heading as="h2" textVariant="heading-strong-xl">
          {title}
        </Heading>
        {href && linkLabel && (
          <Button href={href} size="s" variant="tertiary" suffixIcon="arrowRight">
            {linkLabel}
          </Button>
        )}
      </Row>
      <Scroller fillWidth fadeColor="page">
        <Row fitWidth gap="20" paddingY="4">
          {races.map((race) => (
            <RaceTile key={race.id} race={race} />
          ))}
        </Row>
      </Scroller>
    </Column>
  );
}
