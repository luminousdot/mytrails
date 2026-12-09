"use client";

import { Column, Row, ToggleButton } from "@once-ui-system/core";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";
import type { RoutePoint } from "../lib/climbs";
import { daysUntil } from "../lib/race-utils";
import { HeroCourseMap } from "./HeroCourseMap";
import { RaceMap } from "./RaceMap";

export type HeroMapMode = "course" | "all";

type HeroMapProps = {
  /** The course on show: the one picked in the hero's list. */
  course: { race: Race; route: RoutePoint[]; points: [number, number][] };
  /** Whether it is the next start, which the title card then says. */
  isNext: boolean;
  /** All upcoming races, for the full calendar map. */
  races: Race[];
  mode: HeroMapMode;
  onModeChange: (mode: HeroMapMode) => void;
};

/**
 * Hero map toggle: shows either the picked race's course (climbing sections
 * coloured) or a full calendar map of all upcoming races. The toggle sits in
 * the bottom-right corner of the frame.
 */
export function HeroMap({ course, isNext, races, mode, onModeChange }: HeroMapProps) {
  const { t } = useI18n();
  const past = daysUntil(course.race.date_start) < 0;

  return (
    <Column fill position="relative">
      {mode === "course" ? (
        // Keyed by race, so a new pick mounts a fresh map fitted to its course.
        <HeroCourseMap
          key={course.race.id}
          race={course.race}
          route={course.route}
          points={course.points}
          eyebrow={isNext ? t.home.mapEyebrow : past ? t.home.mapPast : t.home.mapCourse}
        />
      ) : (
        // Full calendar map, same frame as the course map; strip the legend and hint
        // that RaceMap renders outside the frame — they don't suit the hero.
        <Column fill>
          <Column fill radius="none" overflow="hidden">
            <RaceMap races={races} hero />
          </Column>
        </Column>
      )}

      {/* Toggle — bottom-right, above the course map's own bottom card. */}
      <Row
        position="absolute"
        bottom="16"
        right="16"
        zIndex={3}
        gap="4"
        padding="4"
        background="surface"
        border
        radius="l"
        shadow="m"
        s={{ bottom: "8", right: "8" }}
      >
        <ToggleButton
          size="s"
          prefixIcon="mountains"
          label={t.home.mapCourse}
          selected={mode === "course"}
          onClick={() => onModeChange("course")}
        />
        <ToggleButton
          size="s"
          prefixIcon="map"
          label={t.home.mapAll}
          selected={mode === "all"}
          onClick={() => onModeChange("all")}
        />
      </Row>
    </Column>
  );
}
