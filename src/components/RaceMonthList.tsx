"use client";

import { Column, Heading, Row, SegmentedControl, SmartLink, Tag, Text, Tooltip } from "@once-ui-system/core";
import { useMemo, useState } from "react";
import { fill, localePath, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { countryName, formatDate, formatGain, formatKm, formatNumber, longest, toDate } from "../lib/race-utils";
import { steepness, steepnessClass, type Steepness } from "../lib/trail-tools";
import type { Race } from "../lib/types";
import { SeriesTag } from "./RaceTags";

type Sort = "date" | "steepest" | "longest";

/** Strongest tone for the steepest courses; no red, orange or blue. */
const STEEP_TONE: Record<Steepness, "neutral" | "warning" | "brand"> = {
  runnable: "neutral",
  rolling: "neutral",
  hilly: "warning",
  mountain: "brand",
};

const steepOf = (r: Race) => steepness(longest(r)?.distance_km, longest(r)?.elevation_gain_m);

/**
 * The race list as a season: races grouped under their month, each row with the
 * date, the place, every distance, the climb and how steep the course is. Sorted
 * by steepness or length it drops the months and becomes one ranked list.
 */
export function RaceMonthList({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const m = t.monthList;
  const [sort, setSort] = useState<Sort>("date");

  const groups = useMemo(() => {
    if (sort !== "date") {
      const key = sort === "steepest" ? (r: Race) => steepOf(r) ?? -1 : (r: Race) => longest(r)?.distance_km ?? -1;
      return [{ key: "all", label: "", races: [...races].sort((a, b) => key(b) - key(a)) }];
    }
    const byMonth = new Map<string, Race[]>();
    for (const r of races) {
      const k = r.date_start.slice(0, 7);
      byMonth.set(k, [...(byMonth.get(k) ?? []), r]);
    }
    return [...byMonth.entries()].map(([key, list]) => ({
      key,
      label: formatDate(lang, toDate(`${key}-01`), { month: "long", year: "numeric" }),
      races: list,
    }));
  }, [races, sort, lang]);

  return (
    <Column gap="24" fillWidth>
      <Row gap="12" vertical="center" horizontal="between" wrap>
        <SegmentedControl
          fillWidth={false}
          sliding={false}
          semantics="radio"
          aria-label={m.sort}
          value={sort}
          onValueChange={(v) => setSort(v as Sort)}
          buttons={[
            { value: "date", label: m.byDate, prefixIcon: "calendar", tone: "brand" as const },
            { value: "steepest", label: m.steepest, prefixIcon: "stairs", tone: "brand" as const },
            { value: "longest", label: m.longest, prefixIcon: "ruler", tone: "brand" as const },
          ]}
        />
        <Row gap="8" vertical="center" wrap>
          <Text textVariant="label-default-s" onBackground="neutral-medium">{m.steepness}</Text>
          {(["runnable", "rolling", "hilly", "mountain"] as Steepness[]).map((s) => (
            <Tag key={s} size="s" tone={STEEP_TONE[s]}>{t.steepness[s]}</Tag>
          ))}
          <Tooltip content={m.steepnessHint} size="xs" />
        </Row>
      </Row>

      {groups.map((g) => (
        <Column as="section" key={g.key} gap="12" fillWidth aria-label={g.label || undefined}>
          {g.label && (
            <Row gap="12" vertical="baseline">
              <Heading as="h3" textVariant="heading-strong-l" style={{ textTransform: "capitalize" }}>{g.label}</Heading>
              <Text textVariant="body-default-s" onBackground="neutral-weak">{plural(lang, g.races.length, m.racesIn)}</Text>
            </Row>
          )}
          {/* No borders: rows are surfaces with a hairline of page between them. */}
          <Column as="ul" gap="2" radius="l" overflow="hidden" fillWidth>
            {g.races.map((race) => <MonthRow key={race.id} race={race} />)}
          </Column>
        </Column>
      ))}
    </Column>
  );
}

function MonthRow({ race }: { race: Race }) {
  const { lang, t } = useI18n();
  const top = longest(race);
  const steep = steepOf(race);
  const cls = steepnessClass(steep);
  const start = toDate(race.date_start);
  const others = race.distances.slice(1).map((d) => d.distance_km).filter((km): km is number => km != null);
  const shown = others.slice(0, 3);
  return (
    <Row
      as="li"
      background="surface"
      paddingX="20"
      paddingY="16"
      gap="20"
      vertical="center"
      s={{ paddingX: "16", gap: "12" }}
    >
      <Column width="48" minWidth="48" horizontal="center" gap="2" aria-hidden>
        <Text textVariant="heading-strong-l" onBackground="neutral-strong">{start.getDate()}</Text>
        <Text textVariant="label-default-xs" onBackground="neutral-weak" style={{ textTransform: "uppercase" }}>
          {formatDate(lang, start, { weekday: "short" })}
        </Text>
      </Column>
      <Column flex={1} minWidth="0" gap="4">
        <SmartLink href={localePath(lang, `/races/${race.slug}`)}>
          <Text textVariant="label-strong-m" onBackground="neutral-strong" wrap="balance">{race.name}</Text>
        </SmartLink>
        <Row gap="8" vertical="center" wrap>
          <Text textVariant="body-default-s" onBackground="neutral-weak">
            {formatDate(lang, start, { day: "numeric", month: "short" })} · {race.city && race.city.length < 30 ? `${race.city}, ` : ""}
            {countryName(race.country, lang)}
            {shown.length > 0 && ` · ${shown.map((km) => formatNumber(km, lang, 0)).join(", ")} km`}
            {others.length > shown.length && ` ${fill(t.monthList.more, { n: others.length - shown.length })}`}
          </Text>
          {race.series?.map((s) => <SeriesTag key={s.slug} title={s.title} />)}
        </Row>
        {/* Phones: the numbers join the text column. */}
        <Row hide s={{ hide: false }} gap="8" vertical="center" wrap>
          <Text textVariant="label-default-s" onBackground="brand-medium">
            {formatKm(top?.distance_km, lang)} · {formatGain(top?.elevation_gain_m, lang)}
          </Text>
          {cls && <Tag size="s" tone={STEEP_TONE[cls]}>{fill(t.monthList.mPerKm, { n: steep ?? 0 })}</Tag>}
        </Row>
      </Column>
      <Row s={{ hide: true }} gap="24" vertical="center">
        <Column width="5rem" horizontal="end">
          <Text textVariant="label-strong-m" onBackground="neutral-strong">{formatKm(top?.distance_km, lang)}</Text>
        </Column>
        <Column width="6rem" horizontal="end">
          <Text textVariant="body-default-s" onBackground="neutral-medium">{formatGain(top?.elevation_gain_m, lang)}</Text>
        </Column>
        <Column width="7rem" horizontal="end">
          {cls ? (
            <Tooltip content={`${t.steepness[cls]} · ${t.monthList.steepnessHint}`}>
              <Tag size="m" tone={STEEP_TONE[cls]} prefixIcon="stairs">{fill(t.monthList.mPerKm, { n: steep ?? 0 })}</Tag>
            </Tooltip>
          ) : (
            <Text textVariant="body-default-s" onBackground="neutral-weak">–</Text>
          )}
        </Column>
      </Row>
    </Row>
  );
}
