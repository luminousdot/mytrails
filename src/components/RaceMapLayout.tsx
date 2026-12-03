"use client";

import { Button, Column, Heading, Icon, IconButton, Row, SmartLink, Tag, Text } from "@once-ui-system/core";
import { LineChart } from "@once-ui-system/core/data";
import { Map as TrailMap, MapMarker, MapMarkers, MapPin, MapRoute } from "@once-ui-system/core/map";
import { Suspense, useMemo, useRef, useState, type ReactNode } from "react";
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
import { mainClimbs, routeBetween, steepSections, type RoutePoint } from "../lib/climbs";
import type { Race } from "../lib/types";
import type { Map as MapLibreMap } from "maplibre-gl";
import { FuelPlan } from "./FuelPlan";
import { BucketTag, ItraTag } from "./RaceTags";
import { ReportError } from "./ReportError";
import { StartsIn } from "./StartsIn";
import { ISLAND_HEIGHT, PANEL_WIDTH, RaceMapHeader } from "./RaceMapHeader";


// The map takes the whole screen; the header floats over it as islands.
const FULL_HEIGHT = "100dvh";
// Panels start under the header islands: 16px gap, the island, 12px gap.
const PANEL_TOP = `calc(${ISLAND_HEIGHT} + 1.75rem)`;

/**
 * Map-first race page (mock): the race on the left, the course full-bleed in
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
  const trackIndex = Math.max(
    0,
    race.distances.findIndex((d) => d.name && d.name === race.profile?.distance_name),
  );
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

  return (
    <Column fillWidth position="relative" height={FULL_HEIGHT} s={{ height: "fit" }}>
      {/* Wide screens: the header floats over the map, lined up with the panels. Phones keep the bar. */}
      <Row hide={false} s={{ hide: true }}>
        <Suspense>
          <RaceMapHeader race={race} sampleAid={sampleAid} />
        </Suspense>
      </Row>
      {/* The course, full-bleed. */}
      <Column position="absolute" top="0" left="0" fill s={{ position: "relative", height: "60dvh" }}>
        <TrailMap
          fill
          controls={false}
          onMapLoad={(map) => {
            mapRef.current = map;
            frame(map, hasTrack ? path : null);
          }}
          defaultViewport={{ center: start, zoom: hasTrack ? 12 : 11 }}
        >
          {hasTrack && <MapRoute path={path} tone="neutral" width={5} />}
          {hasTrack &&
            sections.map((sec, i) => (
              <MapRoute key={`${sec.kind}-${i}`} path={sec.path} tone={sec.kind === "steep" ? "danger" : "brand"} width={5} />
            ))}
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
          s={{ position: "relative", style: { margin: 0 } }}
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
              <Legend solid="brand-strong" label={t.raceMap.legendClimb} />
              <Legend solid="danger-strong" label={t.raceMap.legendSteep} />
            </Row>
            <IconButton
              size="s"
              variant="tertiary"
              icon={profileOpen ? "chevronDown" : "chevronUp"}
              tooltip={profileOpen ? t.raceMap.hideProfile : t.raceMap.showProfile}
              aria-label={profileOpen ? t.raceMap.hideProfile : t.raceMap.showProfile}
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((o) => !o)}
            />
          </Row>
          {profileOpen && <Profile
              points={points}
              profile={race.profile}
              onHover={setHoverKm}
              marks={
                climbShown
                  ? [
                      { x: climbShown.startKm, label: fill(t.raceMap.climbShort, { n: climbShown.n }), tone: "info" as const },
                      { x: climbShown.endKm, label: t.raceMap.climbTop, tone: "info" as const },
                    ]
                  : aid.map((a) => ({ x: a.chartKm, label: String(a.n) }))
              }
            />}
        </Column>
      )}

      {/* Left: the race. */}
      <Panel side="left">
        <Column gap="16" padding="20" borderBottom>
          <Column gap="8">
            <Heading as="h1" textVariant="display-strong-s" wrap="balance">
              {race.name}
            </Heading>
            <Text textVariant="body-default-m" onBackground="neutral-medium">
              {formatDates(race, lang, true)}
            </Text>
            <Text textVariant="body-default-m" onBackground="neutral-medium">
              {place(race, lang)}
            </Text>
          </Column>
          <Row gap="8" wrap vertical="center">
            <StartsIn date={race.date_start} />
            {race.itra_points ? <ItraTag points={race.itra_points} /> : null}
          </Row>
          <Row gap="8" wrap>
            {race.registration_url && (
              <Button size="s" suffixIcon="arrowUpRight" href={race.registration_url}>
                {r.register}
              </Button>
            )}
            {race.website && (
              <Button size="s" variant="secondary" suffixIcon="arrowUpRight" href={race.website}>
                {r.website}
              </Button>
            )}
            {race.itra_url && (
              <Button size="s" variant="tertiary" suffixIcon="arrowUpRight" href={race.itra_url}>
                ITRA
              </Button>
            )}
          </Row>
        </Column>

        {/* Distances double as the route picker. */}
        <Column gap="8" padding="20" borderBottom>
          <Text textVariant="label-default-s" onBackground="neutral-weak">
            {t.raceMap.distances}
          </Text>
          <Column gap="8" role="radiogroup" aria-label={t.raceMap.distances}>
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
                  radius="m"
                  gap="12"
                  vertical="center"
                  horizontal="between"
                  border={active ? "brand-medium" : "neutral-alpha-weak"}
                  background={active ? "brand-alpha-weak" : "transparent"}
                  cursor="interactive"
                  style={{ textAlign: "left", font: "inherit", color: "inherit" }}
                >
                  <Column gap="2">
                    <Text textVariant="label-strong-m">{d.name ?? formatKm(d.distance_km, lang)}</Text>
                    <Text textVariant="body-default-s" onBackground="neutral-weak">
                      {formatKm(d.distance_km, lang)} · {formatGain(d.elevation_gain_m, lang)}
                      {d.time_limit_hours ? ` · ${fill(r.cutoff, { n: formatNumber(d.time_limit_hours, lang, 1) })}` : ""}
                    </Text>
                  </Column>
                  <Row gap="4" vertical="center">
                    {withTrack && <Icon name="map" size="s" onBackground="brand-medium" aria-label={t.raceMap.track} />}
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
                <Row gap="8" vertical="center">
                  <Tag size="s" tone="warning" label={t.raceMap.sample} />
                  <Text textVariant="body-default-xs" onBackground="neutral-weak" wrap="pretty">
                    {t.raceMap.sampleText}
                  </Text>
                </Row>
              )}
            </Column>
          )}
        </Column>

        {(race.series ?? []).length > 0 && (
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
        )}

        {race.description && (
          <Column padding="20" borderBottom>
            <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">
              {race.description}
            </Text>
          </Column>
        )}

        <Row padding="20" gap="8" wrap>
          <Button variant="secondary" size="s" prefixIcon="map" suffixIcon="arrowUpRight" href={directionsUrl(race)}>
            {r.directions}
          </Button>
          <Button variant="secondary" size="s" prefixIcon="calendar" href={localePath(lang, `/races/${race.slug}/calendar.ics`)}>
            {r.addToCalendar}
          </Button>
          <ReportError slug={race.slug} raceName={race.name} />
        </Row>
      </Panel>

      {/* Right: planning. */}
      <Panel side="right" bare>
        <Column gap="16">
          <FuelPlan race={race} titleVariant="heading-strong-s" />
          {sameMonth.length > 0 && (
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
          )}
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
      padding: wide ? { left: 400, right: 400, top: 110, bottom: 260 } : 40,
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
      s={{ position: "relative", top: undefined, bottom: undefined, left: undefined, right: undefined, width: "100%", radius: undefined, shadow: undefined, hide: false, style: { top: "auto" } }}
    >
      {children}
    </Column>
  );
}

function Legend({ solid, label }: { solid: "brand-strong" | "danger-strong"; label: string }) {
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
}: {
  points: [number, number][];
  profile: NonNullable<Race["profile"]>;
  onHover: (km: number | null) => void;
  marks: { x: number; label: string; tone?: "info" }[];
}) {
  const { lang, t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const data = useMemo(() => points.map(([km, elevation]) => ({ km, elevation })), [points]);
  const total = points[points.length - 1][0];

  const track = (clientX: number) => {
    // The widest path in the chart is the area itself: its left edge is km 0, its right edge the finish.
    const paths = [...(ref.current?.querySelectorAll("svg path") ?? [])].map((p) => p.getBoundingClientRect());
    const area = paths.reduce<DOMRect | null>((w, b) => (!w || b.width > w.width ? b : w), null);
    if (!area || area.width === 0) return;
    const share = (clientX - area.left) / area.width;
    onHover(share < 0 || share > 1 ? null : share * total);
  };

  return (
    <Column
      ref={ref}
      paddingX="8"
      paddingBottom="8"
      onMouseMove={(e) => track(e.clientX)}
      onMouseLeave={() => onHover(null)}
    >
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
