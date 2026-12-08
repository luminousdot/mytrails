"use client";

import { Accordion, Column, Heading, ProgressBar, Text } from "@once-ui-system/core";
import { BarChart } from "@once-ui-system/core/data";
import { useSyncExternalStore } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { daysUntil, formatKm } from "../lib/race-utils";
import type { Race } from "../lib/types";

const subscribeToClock = (callback: () => void) => {
  const timer = setInterval(callback, 60_000);
  return () => clearInterval(timer);
};

export function RaceCountdown({ date }: { date: string }) {
  const { t } = useI18n();
  const days = useSyncExternalStore(subscribeToClock, () => daysUntil(date), () => null);
  if (days === null || days < 0 || days > 30) return null;
  return (
    <Column gap="4">
      <ProgressBar value={30 - days} max={30} size="s" aria-label={t.raceBlocks.countdown} />
      <Text textVariant="label-default-xs" onBackground="neutral-weak">{t.raceBlocks.daysWindow}</Text>
    </Column>
  );
}

export function CourseComparison({ distances }: Pick<Race, "distances">) {
  const { lang, t } = useI18n();
  const labels = t.raceBlocks;
  const courses = distances.map((course) => ({
    course: course.name || formatKm(course.distance_km, lang),
    km: course.distance_km,
    climb: course.elevation_gain_m,
  }));
  const distance = courses.filter((course) => course.km != null);
  const climb = courses.filter((course) => course.climb != null);
  if (Math.max(distance.length, climb.length) < 2) return null;

  return (
    <Accordion title={labels.comparison} size="s">
      <Column gap="16" className="course-comparison">
        {distance.length > 1 && <BarChart data={distance} xKey="course" series={{ key: "km" }} title={labels.distance} orientation="horizontal" height={Math.max(180, distance.length * 36)} />}
        {climb.length > 1 && <BarChart data={climb} xKey="course" series={{ key: "climb" }} title={labels.climb} orientation="horizontal" height={Math.max(180, climb.length * 36)} />}
      </Column>
    </Accordion>
  );
}

export function RaceFaq() {
  const { t } = useI18n();
  const labels = t.raceBlocks;
  const items = [
    [labels.registerQ, labels.registerA],
    [labels.startQ, labels.startA],
    [labels.coursesQ, labels.coursesA],
  ];
  return (
    <Column as="section" gap="8" aria-label={labels.faq}>
      <Heading as="h2" textVariant="heading-strong-l">{labels.faq}</Heading>
      {items.map(([question, answer]) => (
        <Accordion key={question} title={question} size="s">
          <Text textVariant="body-default-m" onBackground="neutral-weak">{answer}</Text>
        </Accordion>
      ))}
    </Column>
  );
}
