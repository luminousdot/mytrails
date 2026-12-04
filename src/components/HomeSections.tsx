"use client";

import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { useMemo, useState } from "react";
import { daysUntil, toDate } from "../lib/race-utils";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";
import { RaceAgenda } from "./RaceAgenda";
import { RaceCards } from "./RaceCards";
import { RaceList } from "./RaceList";
import { RaceMap } from "./RaceMap";
import { saveView, type View } from "./RaceExplorer";

/** The id of the full explorer below the sections, which "See all" jumps to. */
export const ALL_RACES_ID = "all-races";

const NEXT_COUNT = 5;

type WeekGroup = "thisWeek" | "nextWeek" | "later";

/** Monday-based weeks, as calendars in the region count them. */
function weekGroup(iso: string, now = new Date()): WeekGroup {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const days = Math.floor((toDate(iso).getTime() - monday.getTime()) / 86_400_000);
  // A race that started last week and is still running belongs to this week.
  if (days < 7) return "thisWeek";
  if (days < 14) return "nextWeek";
  return "later";
}
const FEATURED_COUNT = 6;

/**
 * The home page's four views laid out as sections, each a slice of the season:
 * the next starts as a list, the next races with a photo as cards, every upcoming
 * race on the map, and this month as the calendar. The full explorer with its
 * filters and view toggle follows them.
 */
export function HomeSections({ races }: { races: Race[] }) {
  const { t } = useI18n();
  // Worked out in the browser, so a cached page still counts from today.
  const upcoming = useMemo(() => races.filter((r) => daysUntil(r.date_end ?? r.date_start) >= 0), [races]);
  const nextGroups = useMemo(() => {
    const groups = new Map<WeekGroup, Race[]>();
    for (const race of upcoming.slice(0, NEXT_COUNT)) {
      const g = weekGroup(race.date_start);
      groups.set(g, [...(groups.get(g) ?? []), race]);
    }
    return [...groups.entries()];
  }, [upcoming]);
  const featured = useMemo(() => upcoming.slice(NEXT_COUNT).filter((r) => r.cover).slice(0, FEATURED_COUNT), [upcoming]);
  const [month, setMonth] = useState<Date>(() => {
    const first = upcoming[0] ? toDate(upcoming[0].date_start) : new Date();
    return new Date(first.getFullYear(), first.getMonth(), 1);
  });

  if (upcoming.length === 0) return null;

  return (
    <Column fillWidth gap="64">
      <Section title={t.sections.nextTitle} lead={t.sections.nextLead} view="list">
        <Column gap="24">
          {nextGroups.map(([group, list]) => (
            <Column key={group} gap="8">
              <Text as="h3" textVariant="label-strong-m" onBackground="neutral-medium">
                {t.sections[group]}
              </Text>
              <RaceList races={list} paginated={false} />
            </Column>
          ))}
        </Column>
      </Section>

      {featured.length > 0 && (
        <Section title={t.sections.featuredTitle} lead={t.sections.featuredLead} view="cards">
          <RaceCards races={featured} swipe />
        </Section>
      )}

      <Section title={t.sections.mapTitle} lead={t.sections.mapLead} view="map">
        <RaceMap races={upcoming} />
      </Section>

      <Section title={t.sections.calendarTitle} lead={t.sections.calendarLead} view="calendar">
        <RaceAgenda races={upcoming} month={month} onMonthChange={setMonth} />
      </Section>
    </Column>
  );
}

function Section({
  title,
  lead,
  view,
  children,
}: {
  title: string;
  lead: string;
  view: View;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const seeAll = () => {
    saveView(view);
    document.getElementById(ALL_RACES_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <Column as="section" fillWidth gap="20" aria-label={title}>
      <Row gap="16" vertical="end" horizontal="between" s={{ direction: "column", horizontal: "start", vertical: "start" }}>
        <Column gap="4">
          <Heading as="h2" textVariant="heading-strong-xl">
            {title}
          </Heading>
          <Text textVariant="body-default-m" onBackground="neutral-weak" wrap="pretty">
            {lead}
          </Text>
        </Column>
        <Button size="s" variant="secondary" suffixIcon="arrowRight" onClick={seeAll}>
          {t.sections.seeAll}
        </Button>
      </Row>
      {children}
    </Column>
  );
}
