"use client";

import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { Map as TrailMap, MapRoute } from "@once-ui-system/core/map";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { steepSections, type RoutePoint } from "../lib/climbs";
import { formatDates, formatGain, formatKm } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { Legend, SectionSummary, sectionUnder } from "./RaceMapLayout";

/**
 * The home hero's map: one race's course with its climbing stretches
 * coloured, as on the race's map page. Pointing at a stretch shows its
 * climb; a click or tap keeps it highlighted. Scroll zoom stays off (and on
 * phones dragging too) so the page scrolls past it.
 */
export function HeroCourseMap({
  race,
  route,
  points,
  eyebrow,
}: {
  /** Leads the meta line: "Next course" for the next start, "Course" otherwise. */
  eyebrow?: string;
  race: Race;
  route: RoutePoint[];
  points: [number, number][];
}) {
  const { lang, t } = useI18n();
  const path = useMemo(() => route.map(([lng, lat]) => [lng, lat] as [number, number]), [route]);
  const sections = useMemo(() => steepSections(route, points), [route, points]);

  const [hover, setHover] = useState<{ id: number; x: number; y: number } | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  // The map's handlers are bound once; they read the latest data from here.
  const live = useRef({ sections, route });
  useEffect(() => {
    live.current = { sections, route };
  }, [sections, route]);
  const shown = sections.find((sec) => sec.id === (hover?.id ?? pinned));
  const kept = sections.find((sec) => sec.id === pinned);

  const onLoad = (map: MapLibreMap) => {
    map.scrollZoom.disable();
    const wide = map.getContainer().clientWidth > 768;
    // On phones a finger on the map should still scroll the page.
    if (!wide) {
      map.dragPan.disable();
      map.touchZoomRotate.disable();
    }
    const lngs = path.map((p) => p[0]);
    const lats = path.map((p) => p[1]);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      // Leave room for the key card: on the left when wide, along the bottom on phones.
      { padding: wide ? { top: 40, right: 40, bottom: 40, left: 360 } : { top: 110, right: 24, bottom: 160, left: 24 }, duration: 0 },
    );
    const hit = (point: { x: number; y: number }) => sectionUnder(map, point, live.current.sections, live.current.route);
    map.on("mousemove", (e) => {
      const sec = hit(e.point);
      map.getCanvas().style.cursor = sec ? "pointer" : "";
      setHover(sec ? { id: sec.id, x: e.point.x, y: e.point.y } : null);
    });
    map.on("mouseout", () => setHover(null));
    map.on("click", (e) => {
      const sec = hit(e.point);
      setPinned((current) => (sec ? (current === sec.id ? null : sec.id) : null));
    });
  };

  return (
    <Column fill position="relative">
      {/* The frame around it draws the edge and corners; the map itself stays square and borderless. */}
      <TrailMap fill radius="none" border={undefined} controls={false} onMapLoad={onLoad} defaultViewport={{ center: path[0], zoom: 11 }}>
        <MapRoute path={path} tone="neutral" width={5} />
        {sections.map((sec, i) => (
          <MapRoute key={`${sec.kind}-${i}`} path={sec.path} tone={sec.kind === "steep" ? "brand" : "warning"} width={5} />
        ))}
        {shown && <MapRoute key={`shown-${shown.id}`} path={shown.path} tone="accent" width={9} />}
      </TrailMap>

      {hover && shown && (
        <Column
          role="tooltip"
          position="absolute"
          zIndex={2}
          paddingX="12"
          paddingY="8"
          background="surface"
          border
          radius="m"
          shadow="l"
          pointerEvents="none"
          style={{ left: hover.x + 14, top: hover.y + 14, whiteSpace: "nowrap" }}
        >
          <SectionSummary section={shown} />
        </Column>
      )}

      {/* The title: which race this is. */}
      <Column
        position="absolute"
        top="16"
        left="16"
        zIndex={1}
        gap="4"
        paddingX="16"
        paddingY="12"
        background="surface"
        border
        radius="l"
        shadow="m"
        maxWidth="24rem"
        s={{ top: "8", left: "8" }}
      >
        <Heading as="h2" textVariant="heading-strong-l">
          {race.name}
        </Heading>
        {/* "Next course" leads the meta line rather than sitting above the name. */}
        <Text textVariant="body-default-s" onBackground="neutral-medium">
          {[eyebrow ?? t.home.mapEyebrow, formatDates(race, lang), race.profile && formatKm(race.profile.distance_km, lang), race.profile && formatGain(race.profile.elevation_gain_m, lang)]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </Column>

      {/* The key, the kept stretch and the way to the full map, in one card. */}
      <Column
        position="absolute"
        bottom="16"
        left="16"
        zIndex={1}
        gap="8"
        padding="12"
        background="surface"
        border
        radius="l"
        shadow="m"
        maxWidth="24rem"
        s={{ bottom: "8", left: "8" }}
      >
        {/* A pinned climb shows its numbers here; otherwise the card stays to the legend and the way in. */}
        {kept && <SectionSummary section={kept} />}
        <Row gap="12" vertical="center" wrap>
          <Legend solid="warning-strong" label={t.raceMap.legendClimb} />
          <Legend solid="brand-strong" label={t.raceMap.legendSteep} />
          <Button size="s" variant="secondary" rounded href={localePath(lang, `/races/${race.slug}`)} suffixIcon="arrowRight">
            {t.home.mapOpen}
          </Button>
        </Row>
      </Column>
    </Column>
  );
}
