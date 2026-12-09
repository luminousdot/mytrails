"use client";

import { Calendar, addDays, viewDays, type CalendarView } from "@once-ui-system/core/calendar";
import { Column, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { intlLocale, localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { buckets, raceBucket, toDate } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { DistanceLegend } from "./DistanceLegend";

export function RaceAgenda({
  races,
  date,
  onDateChange,
}: {
  races: Race[];
  date: Date;
  onDateChange: (date: Date) => void;
}) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [view, setView] = useState<CalendarView>("month");
  const events = useMemo(() => races.map((race) => ({
    id: race.id,
    slug: race.slug,
    title: race.name,
    start: toDate(race.date_start),
    // Race dates are inclusive, while Calendar expects an exclusive end.
    end: addDays(toDate(race.date_end ?? race.date_start), 1),
    allDay: true,
    tone: buckets[raceBucket(race)].tone,
  })), [races]);
  const days = viewDays(view, date, 1);
  const end = addDays(days[days.length - 1], 1);
  const hasRaces = events.some((event) => event.start < end && event.end > days[0]);

  return (
    <Column background="surface" radius="l" padding="16" gap="12" s={{ padding: "8" }}>
      <Calendar
        className="race-calendar"
        events={events}
        date={date}
        onDateChange={onDateChange}
        view={view}
        onViewChange={setView}
        locale={intlLocale[lang]}
        weekStartsOn={1}
        // The dates have no start times. Week and day display the event bars above the hours grid.
        height="0px"
        renderEvent={(event) => <Text as="span" className="race-calendar-title" title={event.title}>{event.title}</Text>}
        onEventSelect={(event) => router.push(localePath(lang, `/races/${event.slug}`))}
        labels={{
          ...t.agenda,
          today: t.common.today,
          more: (count) => t.agenda.more.replace("{n}", String(count)),
        }}
      />
      {!hasRaces && (
        <Text role="status" textVariant="body-default-s" onBackground="neutral-medium">
          {t.agenda.none}
        </Text>
      )}
      <DistanceLegend />
    </Column>
  );
}
