"use client";

import { Column, IconButton, Row, SmartLink, Text } from "@once-ui-system/core";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatDates, formatGain, formatKm, longest, place, raceBucket } from "../../lib/race-utils";
import { useSavedRaces } from "../../lib/saved-races";
import type { Race } from "../../lib/types";
import { RaceCover } from "../RaceCover";
import { RaceThumb } from "../RaceThumb";
import { BucketTag, ItraTag } from "../RaceTags";
import { StartsIn } from "../StartsIn";

/** "42 km · 2 100 m D+", the longest course of a race. */
export function courseLine(race: Race, lang: Parameters<typeof formatKm>[1]) {
  const top = longest(race);
  return [
    top?.distance_km ? formatKm(top.distance_km, lang) : null,
    top?.elevation_gain_m ? formatGain(top.elevation_gain_m, lang) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Bookmark toggle shared by every tile and card on the test layout. */
export function SaveButton({ race, size = "m", variant }: { race: Race; size?: "s" | "m" | "l"; variant?: "secondary" | "tertiary" }) {
  const { t } = useI18n();
  const { isSaved, toggle } = useSavedRaces();
  const saved = isSaved(race.id);
  const label = saved ? t.raceHeader.saved : t.raceHeader.save;
  return (
    <IconButton
      icon="bookmark"
      size={size}
      variant={saved ? "primary" : (variant ?? "secondary")}
      tooltip={label}
      aria-label={label}
      aria-pressed={saved}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(race.id);
      }}
    />
  );
}

/**
 * A 16:9 race tile for a horizontal row (Streaming 1's feed). It shows the
 * same facts at rest and on hover; hover only lifts the tile a step.
 */
export function RaceTile({ race, width = "20rem" }: { race: Race; width?: string }) {
  const { lang } = useI18n();
  const course = courseLine(race, lang);
  return (
    <Column style={{ width, flexShrink: 0 }}>
      <SmartLink href={localePath(lang, `/races/${race.slug}`)} unstyled fillWidth>
        <Column fillWidth gap="12" padding="8" radius="l-4" className="stream-card">
          <Column fillWidth radius="l" overflow="hidden" style={{ aspectRatio: "16 / 9" }}>
            <RaceCover race={race} />
          </Column>
          <Column gap="4" paddingX="8" paddingBottom="8">
            <Row fillWidth horizontal="between" vertical="center" gap="8">
              <StartsIn date={race.date_start} size="s" />
              <SaveButton race={race} size="s" variant="tertiary" />
            </Row>
            <Text textVariant="label-strong-m" onBackground="neutral-strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {race.name}
            </Text>
            <Text textVariant="label-default-s" onBackground="neutral-weak" suppressHydrationWarning>
              {formatDates(race, lang)} · {place(race, lang)}
            </Text>
            {course && (
              <Text textVariant="label-default-s" onBackground="neutral-medium" style={{ whiteSpace: "nowrap" }}>
                {course}
              </Text>
            )}
          </Column>
        </Column>
      </SmartLink>
    </Column>
  );
}

/**
 * Compact card for a grid (Streaming 3's show cards): a square thumbnail,
 * the name with one tag, place and course, and a save button.
 */
export function RaceRowCard({ race }: { race: Race }) {
  const { lang } = useI18n();
  return (
    <SmartLink href={localePath(lang, `/races/${race.slug}`)} unstyled fillWidth>
      <Row fillWidth gap="12" padding="12" radius="l" background="surface" vertical="center" className="stream-card">
        <RaceThumb race={race} />
        <Column gap="4" flex={1} minWidth="0">
          <Text textVariant="label-strong-m" onBackground="neutral-strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {race.name}
          </Text>
          <Text textVariant="label-default-s" onBackground="neutral-weak" suppressHydrationWarning>
            {formatDates(race, lang)} · {place(race, lang)}
          </Text>
          <Row gap="8" vertical="center" wrap>
            {race.itra_points ? <ItraTag points={race.itra_points} /> : <BucketTag bucket={raceBucket(race)} />}
            {courseLine(race, lang) && (
              <Text textVariant="label-default-s" onBackground="neutral-medium" style={{ whiteSpace: "nowrap" }}>
                {courseLine(race, lang)}
              </Text>
            )}
          </Row>
        </Column>
        <SaveButton race={race} size="s" variant="tertiary" />
      </Row>
    </SmartLink>
  );
}
