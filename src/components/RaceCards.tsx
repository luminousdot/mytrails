"use client";

import { BucketTag, ItraTag } from "./RaceTags";
import { Card, Column, Grid, Row, Scroller, Text } from "@once-ui-system/core";
import { daysUntil, formatDate, formatGain, formatKm, longest, place, raceBucket, toDate } from "../lib/race-utils";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { startsIn } from "../i18n/words";
import type { Race } from "../lib/types";
import { RaceCover } from "./RaceCover";


/**
 * Race cards in a grid. With `swipe`, phones get a Scroller track instead of
 * a tall stack — touch-draggable, edge-faded, one card at a time (home page
 * featured strip).
 */
export function RaceCards({ races, swipe }: { races: Race[]; swipe?: boolean }) {
  const grid = (
    <Grid as="ul" columns="3" gap="16" m={{ columns: "2" }} s={{ columns: "1", hide: swipe }}>
      {races.map((race) => (
        <Column as="li" key={race.id} fillWidth>
          <RaceCard race={race} />
        </Column>
      ))}
    </Grid>
  );
  if (!swipe) return grid;
  return (
    <>
      {grid}
      {/* Phone: Scroller track — draggable, snapping, edge-faded. */}
      <Scroller
        hide
        s={{ hide: false }}
        gap="12"
        draggable
        tile={{ width: "82%" }}
        style={{ marginInline: "calc(-1 * var(--static-space-24))", paddingInline: "var(--static-space-24)" }}
        paddingBottom="8"
      >
        {races.map((race) => (
          <RaceCard key={race.id} race={race} />
        ))}
      </Scroller>
    </>
  );
}

function RaceCard({ race }: { race: Race }) {
  const { lang } = useI18n();
  const top = longest(race);
  const bucket = raceBucket(race);
  const start = toDate(race.date_start);
  const days = daysUntil(race.date_start);

  return (
    <Card href={localePath(lang, `/races/${race.slug}`)} fillHeight direction="column" border={false} style={{ width: "100%", overflow: "hidden" }}>
      <Column fillWidth height="160px">
        <RaceCover race={race} />
      </Column>
      <Column fillWidth flex={1} padding="20" gap="16">
        <Row gap="16" vertical="start">
          <Column
            width="56px"
            paddingY="8"
            radius="m"
            background="brand-alpha-weak"
            horizontal="center"
            gap="2"
            aria-hidden
          >
            <Text textVariant="heading-strong-l" onBackground="brand-strong">
              {formatDate(lang, start, { day: "numeric" })}
            </Text>
            <Text textVariant="label-default-s" onBackground="brand-medium">
              {formatDate(lang, start, { month: "short" })}
            </Text>
            {start.getFullYear() !== new Date().getFullYear() && (
              <Text textVariant="label-default-xs" onBackground="brand-medium">
                {start.getFullYear()}
              </Text>
            )}
          </Column>
          <Column gap="4" flex={1} minWidth="0">
            <Text as="h3" textVariant="heading-strong-s" wrap="balance">
              {race.name}
            </Text>
            <Text textVariant="body-default-s" onBackground="neutral-weak">
              {place(race, lang)}
            </Text>
            {/* The longest course, on its own line so a number never breaks from its unit. */}
            <Text textVariant="body-default-s" onBackground="neutral-medium" style={{ whiteSpace: "nowrap" }}>
              {[
                top?.distance_km ? formatKm(top.distance_km, lang) : null,
                top?.elevation_gain_m ? formatGain(top.elevation_gain_m, lang) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </Column>
        </Row>


        <Row gap="8" vertical="center" horizontal="between" marginTop="auto">
          {/* ITRA points say more than the distance class, so they take its place when a race has them. */}
          {race.itra_points ? <ItraTag points={race.itra_points} /> : <BucketTag bucket={bucket} />}
          <Text textVariant="body-default-s" onBackground="neutral-weak">
            {startsIn(lang, days)}
          </Text>
        </Row>
      </Column>
    </Card>
  );
}
