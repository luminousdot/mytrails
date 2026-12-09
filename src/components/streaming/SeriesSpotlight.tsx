"use client";

import { Button, Column, Fade, Heading, Media, Row, Scroller, SegmentedControl, SmartLink, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatDates, place, seriesName } from "../../lib/race-utils";
import type { Race, RaceSeries } from "../../lib/types";
import { count } from "../../i18n/words";
import { RaceCover } from "../RaceCover";
import { RaceThumb } from "../RaceThumb";
import { StartsIn } from "../StartsIn";
import { courseLine } from "./RaceTile";

export type Spotlight = { series: RaceSeries; races: Race[] };

/**
 * Streaming 2, as a series: a "next race" strip in place of the live bar, the
 * series as the big player with its upcoming races as the "Up next" queue,
 * and every series as the recommendations row.
 */
export function SeriesSpotlight({ spotlights, allSeries }: { spotlights: Spotlight[]; allSeries: RaceSeries[] }) {
  const { lang, t } = useI18n();
  const s = t.streamLab;
  const [slug, setSlug] = useState(spotlights[0]?.series.slug);
  const current = spotlights.find((x) => x.series.slug === slug) ?? spotlights[0];
  if (!current) return null;

  const { series, races } = current;
  const next = races[0];
  const short = seriesName(series.title).short;
  const seriesHref = localePath(lang, `/series/${series.slug}`);

  return (
    <Column as="section" fillWidth gap="24" aria-label={s.seriesTitle}>
      <Row fillWidth horizontal="between" vertical="center" gap="16" wrap>
        <Heading as="h2" textVariant="heading-strong-xl">
          {s.seriesTitle}
        </Heading>
        {spotlights.length > 1 && (
          <SegmentedControl
            aria-label={s.seriesTitle}
            fillWidth={false}
            buttons={spotlights.map((x) => ({ value: x.series.slug, label: seriesName(x.series.title).short }))}
            value={current.series.slug}
            onValueChange={(v) => setSlug(v)}
          />
        )}
      </Row>

      {next && (
        <Row
          fillWidth
          padding="12"
          paddingX="16"
          gap="16"
          radius="l"
          background="brand-alpha-weak"
          vertical="center"
          horizontal="between"
          wrap
        >
          <Row gap="12" vertical="center" minWidth="0">
            <Text textVariant="label-strong-s" onBackground="brand-strong">
              {fill(s.nextInSeries, { series: short })}
            </Text>
            <Text textVariant="label-default-s" onBackground="neutral-strong">
              {next.name}
            </Text>
          </Row>
          <Row gap="12" vertical="center">
            <StartsIn date={next.date_start} size="s" />
            <Button size="s" variant="secondary" href={localePath(lang, `/races/${next.slug}`)}>
              {s.details}
            </Button>
          </Row>
        </Row>
      )}

      <Row fillWidth gap="16" s={{ direction: "column" }}>
        {/* The "player": the series cover, or its next race's. */}
        <Column flex={3} minWidth="0" radius="l" overflow="hidden" style={{ aspectRatio: "16 / 9" }}>
          {series.cover_url ? (
            <Media src={series.cover_url} alt="" unoptimized objectFit="cover" fill style={{ height: "100%" }} />
          ) : next ? (
            <Column fill><RaceCover race={next} wide /></Column>
          ) : null}
          <Fade fillWidth height="16rem" to="top" position="absolute" bottom="0" left="0" pointerEvents="none" />
          <Row
            fillWidth
            position="absolute"
            bottom="0"
            left="0"
            padding="20"
            gap="16"
            vertical="end"
            horizontal="between"
            wrap
          >
            <Row gap="12" vertical="center" minWidth="0">
              {series.logo_url && (
                <Column width="48px" height="48px" radius="m" background="surface" center padding="4" style={{ flexShrink: 0 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={series.logo_url} alt="" width={40} height={40} style={{ objectFit: "contain" }} />
                </Column>
              )}
              <Column gap="4" minWidth="0">
                <Heading as="h3" textVariant="heading-strong-l">
                  {series.title}
                </Heading>
                <Text textVariant="body-default-s" onBackground="neutral-medium">
                  {count(lang, races.length, s.upcoming)}
                </Text>
              </Column>
            </Row>
            <Button href={seriesHref} size="m" suffixIcon="arrowRight">
              {s.openSeries}
            </Button>
          </Row>
        </Column>

        {/* The queue. */}
        <Column flex={2} minWidth="18rem" gap="4" padding="12" radius="l" background="surface">
          <Row paddingX="8" paddingY="4">
            <Text as="h3" textVariant="label-strong-m" onBackground="neutral-weak">
              {s.upNext}
            </Text>
          </Row>
          {races.length === 0 && (
            <Row padding="8">
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {s.noUpcoming}
              </Text>
            </Row>
          )}
          {races.slice(0, 5).map((race) => (
            <SmartLink key={race.id} href={localePath(lang, `/races/${race.slug}`)} unstyled fillWidth>
              <Row fillWidth gap="12" padding="8" radius="m" vertical="center" className="stream-card">
                <RaceThumb race={race} />
                <Column gap="2" flex={1} minWidth="0">
                  <Text textVariant="label-strong-s" onBackground="neutral-strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {race.name}
                  </Text>
                  <Text textVariant="label-default-s" onBackground="neutral-weak" suppressHydrationWarning>
                    {formatDates(race, lang)} · {place(race, lang)}
                  </Text>
                  {courseLine(race, lang) && (
                    <Text textVariant="label-default-xs" onBackground="neutral-medium">
                      {courseLine(race, lang)}
                    </Text>
                  )}
                </Column>
              </Row>
            </SmartLink>
          ))}
        </Column>
      </Row>

      {/* Recommendations row: every series. */}
      <Column fillWidth gap="12">
        <Row fillWidth horizontal="between" vertical="center">
          <Text as="h3" textVariant="heading-strong-s">
            {s.allSeries}
          </Text>
          <Button href={localePath(lang, "/series")} size="s" variant="tertiary" suffixIcon="arrowRight">
            {t.series.nav}
          </Button>
        </Row>
        <Scroller fillWidth fadeColor="page">
          <Row fitWidth gap="12" paddingY="4">
            {allSeries.map((x) => (
              <SmartLink key={x.slug} href={localePath(lang, `/series/${x.slug}`)} unstyled>
                <Column width="12rem" gap="12" padding="16" radius="l" background="surface" horizontal="center" className="stream-card">
                  <Column width="64px" height="64px" center>
                    {x.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={x.logo_url} alt="" width={64} height={64} style={{ objectFit: "contain" }} />
                    ) : (
                      <Text textVariant="heading-strong-l" onBackground="brand-medium">
                        {seriesName(x.title).short.slice(0, 3)}
                      </Text>
                    )}
                  </Column>
                  <Text textVariant="label-default-s" onBackground="neutral-strong" align="center" wrap="balance">
                    {x.title}
                  </Text>
                </Column>
              </SmartLink>
            ))}
          </Row>
        </Scroller>
      </Column>
    </Column>
  );
}
