"use client";

import { Column, Row, ToggleButton } from "@once-ui-system/core";
import { useState } from "react";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";
import type { RoutePoint } from "../lib/climbs";
import { HeroCourseMap } from "./HeroCourseMap";
import { RaceMap } from "./RaceMap";

type HeroMapProps = {
  /** The course map — the next race with a GPX route. */
  course: { race: Race; route: RoutePoint[]; points: [number, number][] };
  /** All upcoming races, for the full calendar map. */
  races: Race[];
};

/**
 * Hero map toggle: shows either the next race's course (climbing sections
 * coloured) or a full calendar map of all upcoming races. Defaults to the
 * course map. The toggle sits in the bottom-right corner of the frame.
 */
export function HeroMap({ course, races }: HeroMapProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"course" | "all">("course");

  return (
    <Column fill position="relative">
      {mode === "course" ? (
        <HeroCourseMap race={course.race} route={course.route} points={course.points} />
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
          onClick={() => setMode("course")}
        />
        <ToggleButton
          size="s"
          prefixIcon="map"
          label={t.home.mapAll}
          selected={mode === "all"}
          onClick={() => setMode("all")}
        />
      </Row>
    </Column>
  );
}
