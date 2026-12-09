"use client";

import { Column, Row, SmartLink, Tag, Text } from "@once-ui-system/core";
import { useMemo } from "react";
import { countryName, daysUntil, formatDate, formatGain, formatKm, toDate } from "../lib/race-utils";
import { fill, localePath, plural, type Locale } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { startsIn } from "../i18n/words";
import type { SeriesEdition, SeriesRace } from "../lib/types";

// What is next and what is past depends on the visitor's clock, so both lists
// are worked out in the browser rather than baked into the prerendered page.

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function longestOf(e: SeriesEdition) {
  return [...e.distances].sort((a, b) => (b.distance_km ?? 0) - (a.distance_km ?? 0))[0];
}

function where(e: SeriesEdition, lang: Locale) {
  const country = countryName(e.country, lang);
  return e.city ? `${e.city}, ${country}` : country;
}

/** Our race page when the edition is in the calendar, else its page on mountain-race.rs. */
function href(e: SeriesEdition, lang: Locale) {
  return e.slug ? localePath(lang, `/races/${e.slug}`) : e.url;
}

function expectedMonth(last: Date) {
  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let year = last.getFullYear() + 1;
  while (new Date(year, last.getMonth(), 1) < thisMonth) year++;
  return new Date(year, last.getMonth(), 1);
}

/** Every race in the series: its next edition, or the month it usually comes back. */
export function SeriesRaces({ races }: { races: SeriesRace[] }) {
  const { lang, t } = useI18n();
  const s = t.series;
  const rows = useMemo(
    () =>
      races.map((race) => {
        const live = race.editions.filter((e) => !e.canceled);
        const next = [...live].reverse().find((e) => daysUntil(e.date_start) >= 0);
        const last = live.find((e) => daysUntil(e.date_start) < 0);
        // An announced edition often has no distances yet; the last one's stand in.
        const shown = [next, last, race.editions[0]].find((e) => e && e.distances.length > 0) ?? next ?? last ?? race.editions[0];
        return { race, next, last, shown };
      }),
    [races],
  );

  return (
    <Column as="ul" background="surface" border radius="l" fillWidth>
      {rows.map(({ race, next, last, shown }, i) => {
        const top = longestOf(shown);
        const others = shown.distances.length - 1;
        const link = href(next ?? shown, lang);
        const place = where(next ?? shown, lang);
        // Without an announced date, the same month a year after the last one,
        // or the year after that when it skipped a season.
        const expected = !next && last ? expectedMonth(toDate(last.date_start)) : null;
        return (
          <Row
            as="li"
            key={race.race_key}
            borderTop={i > 0}
            paddingX="20"
            paddingY="16"
            gap="16"
            vertical="center"
            horizontal="between"
            s={{ direction: "column", horizontal: "start", vertical: "start" }}
          >
            <Column gap="4" minWidth="0">
              {link ? (
                <SmartLink href={link}>
                  <Text textVariant="label-strong-m" onBackground="neutral-strong">
                    {race.name}
                  </Text>
                </SmartLink>
              ) : (
                <Text textVariant="label-strong-m">{race.name}</Text>
              )}
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {place}
                {top?.distance_km ? ` · ${formatKm(top.distance_km, lang)}` : ""}
                {top?.elevation_gain_m ? ` · ${formatGain(top.elevation_gain_m, lang)}` : ""}
                {others > 0 ? ` · ${fill(t.common.shorter, { n: others })}` : ""}
              </Text>
              {last && (
                <Text textVariant="body-default-s" onBackground="neutral-weak" suppressHydrationWarning>
                  {fill(s.lastEdition, { date: formatDate(lang, toDate(last.date_start), { day: "numeric", month: "long", year: "numeric" }) })}
                </Text>
              )}
            </Column>
            <Column gap="4" horizontal="end" s={{ horizontal: "start" }}>
              {next ? (
                <>
                  <Text textVariant="label-strong-m" suppressHydrationWarning>
                    {formatDate(lang, toDate(next.date_start), { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
                  </Text>
                  <Tag size="s" tone="brand" suppressHydrationWarning>
                    {startsIn(lang, daysUntil(next.date_start))}
                  </Tag>
                </>
              ) : expected ? (
                <Text textVariant="body-default-s" onBackground="neutral-medium" suppressHydrationWarning>
                  {fill(s.expected, { month: formatDate(lang, expected, { month: "long", year: "numeric" }) })}
                </Text>
              ) : null}
            </Column>
          </Row>
        );
      })}
    </Column>
  );
}

/** Past editions, newest season first. */
export function SeriesSeasons({ races }: { races: SeriesRace[] }) {
  const { lang, t } = useI18n();
  const s = t.series;
  const seasons = useMemo(() => {
    const byYear = new Map<number, SeriesEdition[]>();
    for (const race of races) {
      for (const e of race.editions) {
        if (daysUntil(e.date_start) >= 0) continue;
        const year = toDate(e.date_start).getFullYear();
        byYear.set(year, [...(byYear.get(year) ?? []), e]);
      }
    }
    return [...byYear.entries()]
      .sort(([a], [b]) => b - a)
      .map(([year, list]) => ({ year, list: list.sort((a, b) => a.date_start.localeCompare(b.date_start)) }));
  }, [races]);

  if (seasons.length === 0) return null;

  return (
    <Column gap="24" fillWidth>
      {seasons.map(({ year, list }) => (
        <Column key={year} gap="8">
          <Row gap="8" vertical="center">
            <Text as="h3" textVariant="heading-strong-m">
              {fill(s.season, { year })}
            </Text>
            <Text textVariant="body-default-s" onBackground="neutral-weak">
              {plural(lang, list.length, t.common.races)}
            </Text>
          </Row>
          <Column as="ul" background="surface" border radius="l">
            {list.map((e, i) => {
              const top = longestOf(e);
              const link = href(e, lang);
              return (
                <Row as="li" key={e.id} borderTop={i > 0} paddingX="16" paddingY="12" gap="16" vertical="center">
                  <Text textVariant="label-default-s" onBackground="neutral-weak" style={{ minWidth: "5.5rem" }}>
                    {cap(formatDate(lang, toDate(e.date_start), { day: "numeric", month: "short" }))}
                  </Text>
                  <Column flex={1} minWidth="0" gap="2">
                    {link ? (
                      <SmartLink href={link}>
                        <Text textVariant="body-default-m" onBackground="neutral-strong">
                          {e.name}
                        </Text>
                      </SmartLink>
                    ) : (
                      <Text textVariant="body-default-m">{e.name}</Text>
                    )}
                  </Column>
                  {e.canceled ? (
                    <Tag size="s" tone="neutral">
                      {s.canceled}
                    </Tag>
                  ) : (
                    top?.distance_km != null && (
                      <Text textVariant="body-default-s" onBackground="neutral-weak" s={{ hide: true }}>
                        {formatKm(top.distance_km, lang)}
                        {top.elevation_gain_m ? ` · ${formatGain(top.elevation_gain_m, lang)}` : ""}
                      </Text>
                    )
                  )}
                </Row>
              );
            })}
          </Column>
        </Column>
      ))}
    </Column>
  );
}
