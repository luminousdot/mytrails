"use client";

import { Button, Column, Heading, Icon, IconButton, Row, SmartLink, Tag, Text, useLayout } from "@once-ui-system/core";
import { LineChart } from "@once-ui-system/core/data";
import { Map as TrailMap, MapMarker, MapMarkers, MapPin, MapRoute } from "@once-ui-system/core/map";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RaceFaq } from "./RaceDetailsBlocks";
import { RegistrationCTA } from "./RegistrationCTA";
import { RaceLogoCover } from "./RaceLogoCover";
import { fill, localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import {
  bucketOf,
  directionsUrl,
  formatDates,
  formatGain,
  formatKm,
  formatNumber,
  place,
  seriesName,
} from "../lib/race-utils";
import { mainClimbs, routeBetween, steepSections, type RoutePoint, type Section } from "../lib/climbs";
import type { Race } from "../lib/types";
import type { Map as MapLibreMap } from "maplibre-gl";
import { FuelPlan } from "./FuelPlan";
import { BucketTag, ItraTag } from "./RaceTags";
import { ReportError } from "./ReportError";
import { StartsIn } from "./StartsIn";
import { RaceSheet, SHEET_PEEK, type SheetSnap } from "./RaceSheet";
import { showFullMap } from "../lib/full-map";
import { ISLAND_HEIGHT, PANEL_WIDTH, PageCompleteness, RaceMapHeader, SaveShare } from "./RaceMapHeader";


// The map takes the whole screen; the header floats over it as islands.
const FULL_HEIGHT = "100dvh";
// Phones: what the top bar and the tab bar's space leave.
const PHONE_HEIGHT = "calc(100dvh - 114px - env(safe-area-inset-bottom))";
// Panels start under the header islands: 16px gap, the island, 12px gap.
const PANEL_TOP = `calc(${ISLAND_HEIGHT} + 1.75rem)`;

/**
 * Map-first race page, for races with a GPX course: the race on the left, the course full-bleed in
 * the middle, the elevation along the bottom, planning on the right. Hovering
 * the profile moves a dot along the route.
 */
export function RaceMapLayout({
  race,
  points,
  route,
  sameMonth,
  sampleAid = false,
}: {
  race: Race;
  points: [number, number][] | null;
  route: RoutePoint[] | null;
  sameMonth: Race[];
  /** The aid stations are made up for the mock; say so on the page. */
  sampleAid?: boolean;
}) {
  const { lang, t } = useI18n();
  const r = t.race;
  // Phones get the pull-up sheet in place of the side panels. Before the width is known, render for wide screens.
  const { width, maxWidth } = useLayout();
  const phone = width > 0 && maxWidth("s");
  // On phones the map fills the screen, so the footer steps aside.
  useEffect(() => (phone ? showFullMap() : undefined), [phone]);
  const trackIndex = Math.max(
    0,
    race.distances.findIndex((d) => d.name && d.name === race.profile?.distance_name),
  );
  const openFuel = typeof window !== "undefined" && window.location.hash === "#fuel-plan";
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>(openFuel ? "full" : "peek");
  const [sheetTab, setSheetTab] = useState(openFuel ? "fuel" : "course");
  const [sheetScrollKey, setSheetScrollKey] = useState(0);
  const [selected, setSelected] = useState(trackIndex);
  const [profileOpen, setProfileOpen] = useState(true);
  const [hoverKm, setHoverKm] = useState<number | null>(null);
  // Which pin's tip is open, and whether it opens leftward so it stays clear of the right panel.
  const [openAid, setOpenAid] = useState<{ n: number; left: boolean } | null>(null);
  const showAid = (n: number, el: HTMLElement) =>
    setOpenAid({ n, left: el.getBoundingClientRect().left > window.innerWidth / 2 });
  const mapRef = useRef<MapLibreMap | null>(null);

  // Only the distance the GPX belongs to has a route; the others show the start.
  const hasTrack = Boolean(route && points && race.profile && selected === trackIndex);
  const path = useMemo(() => route?.map(([lng, lat]) => [lng, lat] as [number, number]) ?? [], [route]);
  const start: [number, number] = route ? [route[0][0], route[0][1]] : [race.lng, race.lat];
  const finish: [number, number] | null = route ? [route[route.length - 1][0], route[route.length - 1][1]] : null;
  const loop = finish ? Math.abs(finish[0] - start[0]) + Math.abs(finish[1] - start[1]) < 0.002 : true;

  // The profile's km and the route's km come from the same GPX but are counted
  // slightly differently; match them by share of the course.
  const hoverAt = useMemo(() => {
    if (hoverKm == null || !route || !points) return null;
    const share = hoverKm / points[points.length - 1][0];
    const target = share * route[route.length - 1][2];
    const i = route.findIndex((p) => p[2] >= target);
    const p = route[i < 0 ? route.length - 1 : i];
    return [p[0], p[1]] as [number, number];
  }, [hoverKm, route, points]);

  const distance = race.distances[selected];

  // Climbing stretches coloured over the line, and the biggest climbs called out.
  const sections = useMemo(() => (route && points ? steepSections(route, points) : []), [route, points]);
  const climbs = useMemo(
    () =>
      route && points
        ? mainClimbs(points).map((c) => {
            const stretch = routeBetween(route, c.from, c.to);
            // The label sits on the summit, so it doesn't cover the climb itself.
            return { ...c, stretch, label: stretch[stretch.length - 1] ?? stretch[0] };
          })
        : [],
    [route, points],
  );
  const midLng = useMemo(() => {
    const lngs = path.map((p) => p[0]);
    return lngs.length ? (Math.min(...lngs) + Math.max(...lngs)) / 2 : 0;
  }, [path]);
  const [openClimb, setOpenClimb] = useState<number | null>(null);
  const climbShown = climbs.find((c) => c.n === openClimb);

  // Steep stretches answer the pointer: hover shows a tip, a click pins the stretch on the profile.
  const [hoverSection, setHoverSection] = useState<{ id: number; x: number; y: number } | null>(null);
  const [pinnedSection, setPinnedSection] = useState<number | null>(null);
  const live = useRef({ sections, route, pinnedSection });
  useEffect(() => {
    live.current = { sections, route, pinnedSection };
  }, [sections, route, pinnedSection]);
  const sectionShown = sections.find((sec) => sec.id === (hoverSection?.id ?? pinnedSection));
  const pinned = sections.find((sec) => sec.id === pinnedSection);
  const bindSections = (map: MapLibreMap) => {
    const hit = (point: { x: number; y: number }) => sectionUnder(map, point, live.current.sections, live.current.route);
    map.on("mousemove", (e) => {
      const sec = hit(e.point);
      map.getCanvas().style.cursor = sec ? "pointer" : "";
      setHoverSection(sec ? { id: sec.id, x: e.point.x, y: e.point.y } : null);
    });
    map.on("mouseout", () => setHoverSection(null));
    map.on("click", (e) => {
      const sec = hit(e.point);
      const next = sec ? (live.current.pinnedSection === sec.id ? null : sec.id) : null;
      setPinnedSection(next);
      if (next != null) {
        setOpenClimb(null);
        setSheetTab("course");
        setSheetSnap((s) => (s === "peek" ? "half" : s));
        setSheetScrollKey((k) => k + 1);
      }
    });
  };

  // Aid stations of the distance on the map, placed on the route by share of the course.
  const courseKm = distance?.distance_km ?? race.profile?.distance_km ?? 0;
  const aid = useMemo(() => {
    if (!hasTrack || !route || !points || !courseKm) return [];
    const routeKm = route[route.length - 1][2];
    const profileKm = points[points.length - 1][0];
    return (distance?.aid_stations ?? [])
      .filter((a) => a.km > 0 && a.km < courseKm)
      .map((a, i) => {
        const share = a.km / courseKm;
        const j = route.findIndex((p) => p[2] >= share * routeKm);
        const p = route[j < 0 ? route.length - 1 : j];
        // The chart marks a row's x value, so snap to the nearest profile point.
        const near = points.reduce((best, q) => (Math.abs(q[0] - share * profileKm) < Math.abs(best[0] - share * profileKm) ? q : best));
        return { n: i + 1, name: a.name, km: a.km, position: [p[0], p[1]] as [number, number], chartKm: near[0], elevation: near[1] };
      })
      .map((a, i, all) => {
        // The stretch to the next stop: its length and the climbing in it.
        const nextKm = all[i + 1]?.km ?? courseKm;
        const toChart = all[i + 1]?.chartKm ?? points[points.length - 1][0];
        let climb = 0;
        for (let k = 1; k < points.length; k++) {
          if (points[k][0] <= a.chartKm || points[k - 1][0] >= toChart) continue;
          climb += Math.max(0, points[k][1] - points[k - 1][1]);
        }
        return { ...a, next: all[i + 1]?.name ?? null, legKm: nextKm - a.km, legClimb: Math.round(climb / 10) * 10 };
      });
  }, [hasTrack, route, points, courseKm, distance]);
  // From the hovered point to the next station, in course km.
  const nextAid = useMemo(() => {
    if (hoverKm == null || !points || !courseKm) return null;
    const here = (hoverKm / points[points.length - 1][0]) * courseKm;
    const next = aid.find((a) => a.km > here);
    return { label: next ? fill(t.raceMap.aidShort, { n: next.n }) : t.raceMap.toFinish, km: (next?.km ?? courseKm) - here };
  }, [hoverKm, points, courseKm, aid, t]);

  // The race's parts, placed in the side panels on wide screens and in the pull-up sheet on phones.
  // Distances double as the route picker.
  const distancesBlock = (
        <Column gap="8" padding="20" borderBottom>
          <Text textVariant="label-default-s" onBackground="neutral-weak">
            {t.raceMap.distances}
          </Text>
          <Column role="radiogroup" aria-label={t.raceMap.distances} border="neutral-alpha-weak" radius="m" overflow="hidden">
            {race.distances.map((d, i) => {
              const active = i === selected;
              const withTrack = i === trackIndex && Boolean(route);
              return (
                <Row
                  key={`${d.name}-${i}`}
                  as="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setSelected(i);
                    if (mapRef.current) frame(mapRef.current, i === trackIndex && route ? path : null, start);
                  }}
                  paddingX="12"
                  paddingY="12"
                  gap="12"
                  vertical="center"
                  horizontal="between"
                  borderTop={i > 0 ? "neutral-alpha-weak" : undefined}
                  background={active ? "brand-alpha-weak" : "transparent"}
                  cursor="interactive"
                  style={{ textAlign: "left", font: "inherit", color: "inherit" }}
                >
                  <Column gap="2" flex={1} minWidth="0">
                    <Text textVariant={active ? "label-strong-m" : "label-default-m"}>{d.name ?? formatKm(d.distance_km, lang)}</Text>
                    <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
                      {formatKm(d.distance_km, lang)} · {formatGain(d.elevation_gain_m, lang)}
                      {d.time_limit_hours ? ` · ${fill(r.cutoff, { n: formatNumber(d.time_limit_hours, lang, 1) })}` : ""}
                    </Text>
                  </Column>
                  <Row gap="4" vertical="center">
                    {withTrack && <Icon name="map" size="s" onBackground="brand-medium" decorative={false} aria-label={t.raceMap.track} />}
                    <BucketTag bucket={bucketOf(d.distance_km)} />
                  </Row>
                </Row>
              );
            })}
          </Column>
          {!hasTrack && (
            <Row gap="8" paddingTop="4">
              <Icon name="info" size="s" onBackground="neutral-weak" />
              <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
                {t.raceMap.noTrackText}
              </Text>
            </Row>
          )}
          {distance?.aid_stations && distance.aid_stations.length > 0 && (
            <Column gap="8">
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {fill(r.aid, { list: distance.aid_stations.map((a) => `${a.name} (km ${formatNumber(a.km, lang, 1)})`).join(", ") })}
              </Text>
              {sampleAid && (
                <Row gap="8" vertical="start">
                  <Tag size="s" tone="warning" label={t.raceMap.sample} style={{ flexShrink: 0 }} />
                  <Text textVariant="body-default-xs" onBackground="neutral-weak" wrap="pretty">
                    {t.raceMap.sampleText}
                  </Text>
                </Row>
              )}
            </Column>
          )}
        </Column>
  );
  const seriesBlock = (race.series ?? []).length > 0 && (
          <Column gap="8" padding="20" borderBottom>
            <Text textVariant="label-default-s" onBackground="neutral-weak">
              {r.partOfSeries}
            </Text>
            {(race.series ?? []).map((s) => (
              <SmartLink key={s.slug} href={localePath(lang, `/series/${s.slug}`)} suffixIcon="chevronRight">
                {seriesName(s.title).short}
              </SmartLink>
            ))}
          </Column>
        );
  const descriptionBlock = race.description && (
          <Column padding="20" borderBottom>
            <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">
              {race.description}
            </Text>
          </Column>
        );
  // Everything that leads off the page, as one quiet list: the course and the race stay in front.
  const actionsBlock = (
    <Column padding="12" gap="4" horizontal="start">
      {race.website && (
        <Button variant="tertiary" size="m" prefixIcon="world" suffixIcon="arrowUpRight" href={race.website}>
          {r.website}
        </Button>
      )}
      {race.itra_url && (
        <Button variant="tertiary" size="m" prefixIcon="medal" suffixIcon="arrowUpRight" href={race.itra_url}>
          ITRA
        </Button>
      )}
      <Button variant="tertiary" size="m" prefixIcon="mapPin" suffixIcon="arrowUpRight" href={directionsUrl(race)}>
        {r.directions}
      </Button>
      <Button variant="tertiary" size="m" prefixIcon="calendar" href={localePath(lang, `/races/${race.slug}/calendar.ics`)}>
        {r.addToCalendar}
      </Button>
      <ReportError slug={race.slug} raceName={race.name} />
    </Column>
  );
  const sameMonthBlock = sameMonth.length > 0 && (
            <Column gap="12" background="surface" border radius="l" padding="16">
              <Text textVariant="label-default-s" onBackground="neutral-weak">
                {t.raceMap.alsoThisMonth}
              </Text>
              <Column gap="4">
                {sameMonth.slice(0, 4).map((other) => (
                  <SmartLink
                    key={other.id}
                    href={localePath(lang, `/races/${other.slug}`)}
                    unstyled
                    fillWidth
                    style={{ textDecoration: "none" }}
                  >
                    <Row fillWidth gap="12" vertical="center" paddingY="8">
                      <Text textVariant="label-strong-s" onBackground="brand-weak" style={{ width: "6.5rem", flexShrink: 0 }}>
                        {formatDates(other, lang)}
                      </Text>
                      <Column flex={1} minWidth="0" gap="2">
                        <Text textVariant="label-strong-s" onBackground="neutral-strong" truncate>
                          {other.name}
                        </Text>
                        <Text textVariant="body-default-xs" onBackground="neutral-weak" truncate>
                          {[place(other, lang), formatKm(other.distances[0]?.distance_km, lang)].filter(Boolean).join(" · ")}
                        </Text>
                      </Column>
                      <Icon name="chevronRight" size="xs" onBackground="neutral-weak" />
                    </Row>
                  </SmartLink>
                ))}
              </Column>
            </Column>
          );

  const profileChart = hasTrack && points && race.profile ? (
    <Profile
              points={points}
              profile={race.profile}
              onHover={setHoverKm}
              band={(pinned ?? (hoverSection ? sectionShown : undefined)) ?? (climbShown ? { from: climbShown.from, to: climbShown.to } : undefined)}
              marks={
                climbShown
                  ? [
                      { x: climbShown.startKm, label: fill(t.raceMap.climbShort, { n: climbShown.n }), tone: "info" as const },
                      { x: climbShown.endKm, label: t.raceMap.climbTop, tone: "info" as const },
                    ]
                  : aid.map((a) => ({ x: a.chartKm, label: String(a.n) }))
              }
            />
  ) : null;

  // The race at a glance: in the left panel on wide screens, above the map on phones.
  const summary = (
    <Column gap="16" padding="20" borderBottom>
      <RaceLogoCover race={race} />
      <Column gap="8">
        <Heading as="h1" textVariant="display-strong-s" wrap="balance">
          {race.name}
        </Heading>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">
          {formatDates(race, lang, true)} · {place(race, lang)}
        </Text>
      </Column>
      <Row gap="8" vertical="center" horizontal="between">
        <Row gap="8" vertical="center" wrap>
          <StartsIn date={race.date_start} size="s" />
          {race.itra_points ? <ItraTag points={race.itra_points} /> : null}
        </Row>
        <SaveShare race={race} />
      </Row>
      <RegistrationCTA race={race} compact />
      <Suspense>
        <PageCompleteness race={race} sampleAid={sampleAid} />
      </Suspense>
    </Column>
  );

  return (
    // Phones: the map fills the screen between the top bar and the tab bar, under the pull-up sheet.
    <Column as="main" id="main" fillWidth position="relative" overflow="hidden" height={FULL_HEIGHT} s={{ height: PHONE_HEIGHT }}>
      {/* Wide screens: the header floats over the map, lined up with the panels. Phones keep the bar. */}
      <Row hide={false} s={{ hide: true }}>
        <Suspense>
          <RaceMapHeader race={race} />
        </Suspense>
      </Row>
      {/* The course, full-bleed. */}
      <Column position="absolute" top="0" left="0" fill>
        <TrailMap
          fill
          radius="none"
          border={undefined}
          controls={false}
          onMapLoad={(map) => {
            mapRef.current = map;
            frame(map, hasTrack ? path : null);
            // On phones the map's box settles after load (and the toolbar resizes the
            // viewport); fit the course again whenever the box changes, until the runner moves the map.
            let moved = false;
            map.once("dragstart", () => (moved = true));
            map.on("zoomstart", (e) => {
              if (e.originalEvent) moved = true;
            });
            const box = new ResizeObserver(() => {
              map.resize();
              if (!moved) frame(map, hasTrack ? path : null);
            });
            box.observe(map.getContainer());
            map.once("remove", () => box.disconnect());
            bindSections(map);
          }}
          defaultViewport={{ center: start, zoom: hasTrack ? 12 : 11 }}
        >
          {hasTrack && <MapRoute path={path} tone="neutral" width={5} />}
          {hasTrack &&
            sections.map((sec, i) => (
              <MapRoute key={`${sec.kind}-${i}`} path={sec.path} tone={sec.kind === "steep" ? "brand" : "warning"} width={5} />
            ))}
          {hasTrack && sectionShown && !climbShown && (
            <MapRoute key={`section-${sectionShown.id}`} path={sectionShown.path} tone="accent" width={9} />
          )}
          {hasTrack && climbShown && climbShown.stretch.length > 1 && (
            <MapRoute key={`climb-${climbShown.n}`} path={climbShown.stretch} tone="accent" width={9} />
          )}
          {hasTrack &&
            climbs.map((c) => (
              // Labels east of the course's middle grow leftward, away from the right panel.
              <MapMarker key={`climb-${c.n}`} position={c.label} anchor={c.label[0] > midLng ? "bottom-right" : "bottom-left"}>
                <Row
                  tabIndex={0}
                  cursor="interactive"
                  onMouseEnter={() => setOpenClimb(c.n)}
                  onMouseLeave={() => setOpenClimb(null)}
                  onFocus={() => setOpenClimb(c.n)}
                  onBlur={() => setOpenClimb(null)}
                  aria-label={fill(t.raceMap.climbLong, { n: c.n, km: formatKm(c.endKm - c.startKm, lang), gain: formatNumber(c.gain, lang) })}
                  gap="4"
                  vertical="center"
                  paddingX="8"
                  paddingY="4"
                  radius="full"
                  background={openClimb === c.n ? "accent-strong" : "surface"}
                  border="neutral-alpha-medium"
                  shadow="m"
                  style={{ marginBottom: 8, whiteSpace: "nowrap" }}
                >
                  <Text textVariant="label-strong-xs" onBackground={openClimb === c.n ? "accent-strong" : "neutral-strong"} data-tabular>
                    {fill(t.raceMap.climb, { n: c.n, gain: formatNumber(c.gain, lang) })}
                  </Text>
                  <Text textVariant="body-default-xs" onBackground="neutral-weak" data-tabular>
                    {formatKm(c.endKm - c.startKm, lang)}
                  </Text>
                </Row>
              </MapMarker>
            ))}
          <MapMarkers
            items={[
              { id: "start", position: start },
              ...(hasTrack && finish && !loop ? [{ id: "finish", position: finish }] : []),
            ]}
            renderItem={(m) => (
              <MapPin icon="flag" tone="brand" aria-label={m.id === "start" ? t.profile.start : t.profile.finish}>
                {m.id === "start" ? (loop && hasTrack ? `${t.profile.start} · ${t.profile.finish}` : t.profile.start) : t.profile.finish}
              </MapPin>
            )}
          />
          {aid.map((a) => (
            <MapMarker key={a.n} position={a.position} anchor="center">
              <Row
                position="relative"
                tabIndex={0}
                cursor="interactive"
                onMouseEnter={(e) => showAid(a.n, e.currentTarget)}
                onMouseLeave={() => setOpenAid(null)}
                onFocus={(e) => showAid(a.n, e.currentTarget)}
                onBlur={() => setOpenAid(null)}
                width="24"
                height="24"
                radius="full"
                center
                solid="brand-strong"
                border="surface"
                aria-label={fill(t.raceMap.aid, { n: a.n, name: a.name })}
                style={{ borderWidth: 2, boxShadow: "var(--shadow-m)" }}
              >
                <Text textVariant="label-strong-xs" onSolid="brand-strong">
                  {a.n}
                </Text>
                {openAid?.n === a.n && (
                  <Column
                    role="tooltip"
                    position="absolute"
                    bottom="32"
                    gap="4"
                    padding="12"
                    background="surface"
                    border
                    radius="m"
                    shadow="l"
                    zIndex={4}
                    style={{
                      ...(openAid.left ? { right: -4 } : { left: -4 }),
                      width: "max-content",
                      maxWidth: "16rem",
                      pointerEvents: "none",
                    }}
                  >
                    <Text textVariant="label-strong-s" onBackground="neutral-strong">
                      {fill(t.raceMap.aid, { n: a.n, name: a.name })}
                    </Text>
                    <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>
                      {fill(t.raceMap.aidAt, { km: formatKm(a.km, lang), m: formatNumber(Math.round(a.elevation), lang) })}
                    </Text>
                    <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>
                      {fill(a.next ? t.raceMap.aidNext : t.raceMap.aidLast, {
                        name: a.next ?? "",
                        km: formatKm(a.legKm, lang),
                        climb: formatNumber(a.legClimb, lang),
                      })}
                    </Text>
                  </Column>
                )}
              </Row>
            </MapMarker>
          ))}
          {hasTrack && hoverAt && (
            <MapMarker position={hoverAt} anchor="center">
              <Row
                width="16"
                height="16"
                radius="full"
                solid="brand-strong"
                border="surface"
                style={{ borderWidth: 3, boxShadow: "var(--shadow-m)" }}
              />
            </MapMarker>
          )}
        </TrailMap>
        {hoverSection && sectionShown && (
          <Column
            role="tooltip"
            position="absolute"
            zIndex={4}
            gap="2"
            paddingX="12"
            paddingY="8"
            background="surface"
            border
            radius="m"
            shadow="l"
            // Past the middle of the screen the tip opens leftward, clear of the right panel.
            style={{
              ...(hoverSection.x > window.innerWidth / 2
                ? { right: `calc(100% - ${hoverSection.x - 14}px)` }
                : { left: hoverSection.x + 14 }),
              top: hoverSection.y + 14,
              pointerEvents: "none",
              whiteSpace: "nowrap",
            }}
          >
            <SectionSummary section={sectionShown} />
            <Text textVariant="body-default-xs" onBackground="neutral-weak">
              {pinnedSection === sectionShown.id ? t.raceMap.sectionUnpin : t.raceMap.sectionPin}
            </Text>
          </Column>
        )}
      </Column>

      {/* Bottom: the elevation, between the two panels. */}
      {hasTrack && points && race.profile && (
        <Column
          position="absolute"
          bottom="16"
          left="16"
          right="16"
          background="surface"
          border
          radius="l"
          shadow="l"
          style={{ marginLeft: `calc(${PANEL_WIDTH} + 1rem)`, marginRight: `calc(${PANEL_WIDTH} + 1rem)` }}
          m={{ style: { marginLeft: `calc(${PANEL_WIDTH} + 1rem)`, marginRight: 0 } }}
          s={{ hide: true }}
        >
          <Row paddingX="16" paddingY="8" gap="20" vertical="center" horizontal="between" wrap>
            <Row gap="20" vertical="center" wrap>
              <Text textVariant="label-strong-s">{t.raceMap.profile}</Text>
              <Stat label={t.profile.track} value={formatKm(race.profile.distance_km, lang)} />
              <Stat label={t.profile.climb} value={`+${formatNumber(race.profile.elevation_gain_m, lang)} m`} />
              {hoverKm == null && <Stat label={t.profile.highest} value={`${formatNumber(race.profile.max_m, lang)} m`} />}
              {hoverKm != null && <Stat label="km" value={formatNumber(hoverKm, lang, 1)} />}
              {nextAid && aid.length > 0 && <Stat label={nextAid.label} value={formatKm(nextAid.km, lang)} />}
            </Row>
            <Row gap="12" vertical="center" flex={1} horizontal="end">
              {pinned && (
                <Row gap="4" vertical="center" paddingLeft="8" paddingRight="4" radius="full" background="accent-alpha-weak">
                  <SectionSummary section={pinned} />
                  <IconButton
                    size="s"
                    variant="ghost"
                    icon="close"
                    tooltip={t.raceMap.sectionClear}
                    aria-label={t.raceMap.sectionClear}
                    onClick={() => setPinnedSection(null)}
                  />
                </Row>
              )}
              <Legend solid="warning-strong" label={t.raceMap.legendClimb} />
              <Legend solid="brand-strong" label={t.raceMap.legendSteep} />
            </Row>
            <IconButton
              size="s"
              variant="tertiary"
              icon="chevronUp"
              // The chevron turns over as the profile opens.
              iconActive={profileOpen}
              tooltip={profileOpen ? t.raceMap.hideProfile : t.raceMap.showProfile}
              aria-label={profileOpen ? t.raceMap.hideProfile : t.raceMap.showProfile}
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((o) => !o)}
            />
          </Row>
          {profileOpen && profileChart}
        </Column>
      )}

      {phone && (
        <RaceSheet
          tab={sheetTab}
          onTabChange={setSheetTab}
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          scrollKey={sheetScrollKey}
          header={
            <Column paddingX="16" paddingBottom="12" gap="4">
              <Heading as="h1" textVariant="heading-strong-l" wrap="balance">
                {race.name}
              </Heading>
              <Row gap="8" vertical="center" horizontal="between">
                <Text textVariant="body-default-s" onBackground="neutral-weak" truncate>
                  {formatDates(race, lang)} · {place(race, lang)}
                </Text>
                <SaveShare race={race} />
              </Row>
            </Column>
          }
          tabs={[
            {
              value: "course",
              label: t.raceMap.tabCourse,
              content: (
                <Column>
                  {profileChart && race.profile && (
                    <Column gap="8" paddingTop="12" paddingX="8" borderBottom>
                      <Row paddingX="8" gap="20" wrap>
                        <Stat label={t.profile.track} value={formatKm(race.profile.distance_km, lang)} />
                        <Stat label={t.profile.climb} value={`+${formatNumber(race.profile.elevation_gain_m, lang)} m`} />
                        {hoverKm == null ? (
                          <Stat label={t.profile.highest} value={`${formatNumber(race.profile.max_m, lang)} m`} />
                        ) : (
                          <Stat label="km" value={formatNumber(hoverKm, lang, 1)} />
                        )}
                      </Row>
                      <Row paddingX="8" gap="12" vertical="center" wrap>
                        <Legend solid="warning-strong" label={t.raceMap.legendClimb} />
                        <Legend solid="brand-strong" label={t.raceMap.legendSteep} />
                      </Row>
                      {pinned && (
                        <Row paddingX="8">
                          <Row gap="4" vertical="center" paddingLeft="8" paddingRight="4" radius="full" background="accent-alpha-weak">
                            <SectionSummary section={pinned} />
                            <IconButton
                              size="s"
                              variant="ghost"
                              icon="close"
                              tooltip={t.raceMap.sectionClear}
                              aria-label={t.raceMap.sectionClear}
                              onClick={() => setPinnedSection(null)}
                            />
                          </Row>
                        </Row>
                      )}
                      {profileChart}
                    </Column>
                  )}
                  {distancesBlock}
                </Column>
              ),
            },
            {
              value: "fuel",
              label: t.raceMap.tabFuel,
              content: (
                <FuelPlan race={race} titleVariant="heading-strong-s" distanceIndex={selected} bare />
              ),
            },
            {
              value: "info",
              label: t.raceMap.tabInfo,
              content: (
                <Column>
                  <Column gap="12" padding="20" borderBottom>
                    <Row gap="8" wrap vertical="center">
                      <StartsIn date={race.date_start} size="s" />
                      {race.itra_points ? <ItraTag points={race.itra_points} /> : null}
                    </Row>
                    <RegistrationCTA race={race} compact />
                  </Column>
                  {seriesBlock}
                  {descriptionBlock}
                  {actionsBlock}
                  <Column padding="16"><RaceFaq /></Column>
                  {sameMonthBlock && <Column paddingX="16" paddingBottom="16">{sameMonthBlock}</Column>}
                  <Suspense>
                    <Column paddingX="16" paddingBottom="16">
                      <PageCompleteness race={race} sampleAid={sampleAid} />
                    </Column>
                  </Suspense>
                </Column>
              ),
            },
          ]}
        />
      )}

      {/* Left: the race. */}
      <Panel side="left">
        {summary}

        {distancesBlock}
        {seriesBlock}
        {descriptionBlock}
        {actionsBlock}
        <Column padding="16"><RaceFaq /></Column>
      </Panel>

      {/* Right: planning. */}
      <Panel side="right" bare>
        <Column id={phone ? undefined : "fuel-plan"} gap="16">
          {!phone && <FuelPlan race={race} titleVariant="heading-strong-s" distanceIndex={selected} />}
          {sameMonthBlock}
        </Column>
      </Panel>

    </Column>
  );
}

/** Fit the route between the floating panels, or centre the start when there's no route. */
function frame(map: MapLibreMap, path: [number, number][] | null, start?: [number, number]) {
  const wide = window.innerWidth > 1024;
  if (!path || path.length < 2) {
    if (start) map.easeTo({ center: start, zoom: 12 });
    return;
  }
  const lngs = path.map((p) => p[0]);
  const lats = path.map((p) => p[1]);
  map.fitBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    {
      // Room for the panels (22rem plus gaps) and the elevation strip.
      padding: wide
        ? { left: 400, right: 400, top: 110, bottom: 260 }
        : window.innerWidth <= 768
          ? { top: 48, bottom: SHEET_PEEK + 24, left: 48, right: 48 }
          : { top: 48, bottom: 48, left: 64, right: 64 },
      duration: 0,
    },
  );
}

function Panel({ side, bare, children }: { side: "left" | "right"; bare?: boolean; children: ReactNode }) {
  return (
    <Column
      position="absolute"
      bottom="16"
      left={side === "left" ? "16" : undefined}
      right={side === "right" ? "16" : undefined}
      width={PANEL_WIDTH}
      background={bare ? undefined : "surface"}
      border={!bare}
      radius="l"
      shadow={bare ? undefined : "l"}
      overflowY="auto"
      style={{ top: PANEL_TOP }}
      scrollbar="minimal"
      m={side === "right" ? { hide: true } : undefined}
      // Phones get the sheet instead.
      s={{ hide: true }}
    >
      {children}
    </Column>
  );
}

/** The chart's plot: the widest path is the elevation area, km 0 at its left edge and the finish at its right. */
function plotArea(box: HTMLElement): DOMRect | null {
  const paths = [...box.querySelectorAll("svg path")].map((p) => p.getBoundingClientRect());
  const area = paths.reduce<DOMRect | null>((w, b) => (!w || b.width > w.width ? b : w), null);
  return area && area.width > 0 ? area : null;
}

/** The steep stretch nearest the pointer, within a few pixels of the line. */
export function sectionUnder(map: MapLibreMap, point: { x: number; y: number }, sections: Section[], route: RoutePoint[] | null) {
  if (!route) return null;
  const REACH = 14;
  let best: { sec: Section; d: number } | null = null;
  for (const sec of sections) {
    let prev = map.project([route[sec.fromIndex][0], route[sec.fromIndex][1]]);
    for (let i = sec.fromIndex + 1; i <= sec.toIndex; i++) {
      const next = map.project([route[i][0], route[i][1]]);
      const d = distanceToSegment(point, prev, next);
      if (d <= REACH && (!best || d < best.d)) best = { sec, d };
      prev = next;
    }
  }
  return best?.sec ?? null;
}

function distanceToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function SectionSummary({ section }: { section: Section }) {
  const { lang, t } = useI18n();
  return (
    <Row gap="8" vertical="center">
      <Row width="12" height="4" radius="full" solid={section.kind === "steep" ? "brand-strong" : "warning-strong"} />
      <Text textVariant="label-strong-xs" onBackground="neutral-strong" data-tabular>
        {fill(t.raceMap.section, {
          kind: section.kind === "steep" ? t.raceMap.sectionSteep : t.raceMap.sectionClimb,
          km: formatKm(section.km, lang),
          gain: formatNumber(section.gain, lang),
          grade: formatNumber(Math.round(section.grade * 100), lang),
        })}
      </Text>
    </Row>
  );
}

export function Legend({ solid, label }: { solid: "brand-strong" | "warning-strong"; label: string }) {
  return (
    <Row gap="4" vertical="center">
      <Row width="12" height="4" radius="full" solid={solid} />
      <Text textVariant="body-default-xs" onBackground="neutral-weak" style={{ whiteSpace: "nowrap" }}>
        {label}
      </Text>
    </Row>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Row gap="4" vertical="center">
      <Text textVariant="body-default-xs" onBackground="neutral-weak">
        {label}
      </Text>
      <Text textVariant="label-strong-s">{value}</Text>
    </Row>
  );
}

/** The elevation chart; reports the km under the pointer so the map can follow. */
function Profile({
  points,
  profile,
  onHover,
  marks,
  band,
}: {
  points: [number, number][];
  profile: NonNullable<Race["profile"]>;
  onHover: (km: number | null) => void;
  marks: { x: number; label: string; tone?: "info" }[];
  /** A stretch to shade, as shares of the course. */
  band?: { from: number; to: number };
}) {
  const { lang, t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const data = useMemo(() => points.map(([km, elevation]) => ({ km, elevation })), [points]);
  const total = points[points.length - 1][0];

  // The shaded stretch is placed over the chart's plot, measured from its area path.
  const bandRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bandRef.current;
    const box = ref.current;
    if (!el || !box) return;
    const place = () => {
      const area = plotArea(box);
      if (!band || !area) {
        el.style.display = "none";
        return;
      }
      const outer = box.getBoundingClientRect();
      el.style.display = "block";
      el.style.left = `${area.left - outer.left + band.from * area.width}px`;
      el.style.width = `${(band.to - band.from) * area.width}px`;
      el.style.top = `${area.top - outer.top}px`;
      el.style.height = `${area.height}px`;
    };
    place();
    const frame = requestAnimationFrame(place);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    observer?.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [band]);

  const track = (clientX: number) => {
    // The widest path in the chart is the area itself: its left edge is km 0, its right edge the finish.
    const area = ref.current ? plotArea(ref.current) : null;
    if (!area) return;
    const share = (clientX - area.left) / area.width;
    onHover(share < 0 || share > 1 ? null : share * total);
  };

  return (
    <Column
      ref={ref}
      position="relative"
      paddingX="8"
      paddingBottom="8"
      onMouseMove={(e) => track(e.clientX)}
      onMouseLeave={() => onHover(null)}
    >
      <div
        ref={bandRef}
        aria-hidden
        style={{
          display: "none",
          position: "absolute",
          zIndex: 1,
          pointerEvents: "none",
          background: "var(--accent-alpha-weak)",
          borderLeft: "2px solid var(--accent-border-strong)",
          borderRight: "2px solid var(--accent-border-strong)",
        }}
      />
      <LineChart
        data={data}
        xKey="km"
        xAxisType="number"
        xDomain={[0, total]}
        series={{ key: "elevation", label: t.profile.elevation, color: "brand", format: (v) => `${formatNumber(Math.round(v), lang)} m` }}
        curve="monotone"
        annotations={marks}
        variant="gradient"
        legend={{ display: false }}
        grid="y"
        border="transparent"
        yDomain={[Math.max(0, Math.floor((profile.min_m - 50) / 100) * 100), Math.ceil((profile.max_m + 50) / 100) * 100]}
        height="9rem"
        aria-label={fill(t.profile.aria, {
          km: formatKm(profile.distance_km, lang),
          gain: profile.elevation_gain_m,
          min: profile.min_m,
          max: profile.max_m,
        })}
      />
    </Column>
  );
}
