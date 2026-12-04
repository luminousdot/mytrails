"use client";

import { Column, Heading, Text } from "@once-ui-system/core";
import { useMemo } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { daysUntil } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { RaceCards } from "./RaceCards";

/**
 * Home: the upcoming races whose course we have, so their pages open on the
 * course map. Worked out in the browser, so a cached page counts from today.
 */
export function CourseRaces({ races, skip }: { races: Race[]; /** The race the hero already shows. */ skip?: string }) {
  const { t } = useI18n();
  // Three is enough to make the point; the list marks the rest with their drawn course.
  const upcoming = useMemo(() => races.filter((r) => r.id !== skip && daysUntil(r.date_end ?? r.date_start) >= 0).slice(0, 3), [races, skip]);
  if (upcoming.length === 0) return null;
  return (
    <Column as="section" fillWidth gap="20" aria-label={t.sections.courseTitle}>
      <Column gap="4">
        <Heading as="h2" textVariant="heading-strong-xl">
          {t.sections.courseTitle}
        </Heading>
        <Text textVariant="body-default-m" onBackground="neutral-weak" wrap="pretty">
          {t.sections.courseLead}
        </Text>
      </Column>
      <RaceCards races={upcoming} swipe />
    </Column>
  );
}
