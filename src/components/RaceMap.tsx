"use client";

import { Button, Column, Line, Row, SmartLink, Tag, Text } from "@once-ui-system/core";
import { Map as TrailMap, MapMarkers, MapPin, MapPopup } from "@once-ui-system/core/map";
import { useMemo, useState } from "react";
import { buckets, formatDates, formatGain, formatKm, longest, place, raceBucket } from "../lib/race-utils";
import { fill, localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";
import { DistanceLegend } from "./DistanceLegend";
import { BucketTag, ItraTag } from "./RaceTags";

type PopupState =
  | { kind: "race"; race: Race; position: [number, number] }
  | { kind: "cluster"; races: Race[]; position: [number, number]; zoomIn: () => void };

type Item = { id: string; race: Race; position: [number, number] };

/** Popup card for a single race. */
function RacePopup({ race, onClose }: { race: Race; onClose: () => void }) {
  const { lang, t } = useI18n();
  const top = longest(race);
  const bucket = raceBucket(race);
  return (
    <Column gap="12" minWidth="200px" maxWidth="260px">
      <Column gap="4" paddingRight="24">
        <Text textVariant="heading-strong-s" wrap="balance">{race.name}</Text>
        <Text textVariant="body-default-xs" onBackground="neutral-weak">{place(race, lang)}</Text>
        <Text textVariant="label-default-s" onBackground="brand-medium">
          {formatDates(race, lang, false, true)}
        </Text>
      </Column>
      {(top?.distance_km || top?.elevation_gain_m) && (
        <Row gap="8" vertical="center" wrap>
          {top.distance_km && (
            <Text textVariant="label-default-s">{formatKm(top.distance_km, lang)}</Text>
          )}
          {top.elevation_gain_m && (
            <Text textVariant="label-default-s" onBackground="neutral-weak">
              {formatGain(top.elevation_gain_m, lang)}
            </Text>
          )}
        </Row>
      )}
      <Row gap="8" vertical="center" wrap>
        {race.itra_points ? <ItraTag points={race.itra_points} /> : <BucketTag bucket={bucket} />}
      </Row>
      <Button
        size="s"
        fillWidth
        href={localePath(lang, `/races/${race.slug}`)}
        suffixIcon="arrowRight"
      >
        {t.race.info}
      </Button>
    </Column>
  );
}

/** Popup card for a cluster of races. */
function ClusterPopup({
  races,
  zoomIn,
  onClose,
}: {
  races: Race[];
  zoomIn: () => void;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  return (
    <Column gap="8" minWidth="200px" maxWidth="280px">
      <Row paddingRight="24">
        <Text textVariant="label-strong-s">
          {fill(t.map.cluster, { n: races.length })}
        </Text>
      </Row>
      <Column
        as="ul"
        gap="0"
        overflowY="auto"
        style={{ maxHeight: "200px" }}
      >
        {races.map((race, i) => (
          <Column as="li" key={race.id} style={{ listStyle: "none" }}>
            {i > 0 && <Line />}
            <SmartLink
              href={localePath(lang, `/races/${race.slug}`)}
              unstyled
            >
              <Column paddingY="8" gap="2">
                <Text textVariant="label-default-s" wrap="balance">{race.name}</Text>
                <Text textVariant="body-default-xs" onBackground="neutral-weak">
                  {formatDates(race, lang, false, true)}
                </Text>
              </Column>
            </SmartLink>
          </Column>
        ))}
      </Column>
      <Button size="s" variant="secondary" fillWidth prefixIcon="zoomIn" onClick={zoomIn}>
        {t.map.zoomIn}
      </Button>
    </Column>
  );
}

export function RaceMap({
  races,
  hero,
  openRace,
}: {
  races: Race[];
  hero?: boolean;
  /** A race whose card is already open when the map loads (the home hero opens the next start). */
  openRace?: Race;
}) {
  const { lang, t } = useI18n();
  const [popup, setPopup] = useState<PopupState | null>(() =>
    openRace ? { kind: "race", race: openRace, position: [openRace.lng, openRace.lat] } : null,
  );

  const items = useMemo<Item[]>(
    () => races.map((race) => ({ id: race.id, race, position: [race.lng, race.lat] as [number, number] })),
    [races],
  );

  const close = () => setPopup(null);

  const map = (
    <Column
      height={hero ? "100%" : "40rem"}
      fill={hero}
      s={hero ? undefined : { height: "28rem" }}
      radius={hero ? "none" : "l"}
      border={!hero}
      overflow="hidden"
    >
      <TrailMap
        fill
        controls
        cooperativeGestures
        bounds={items.map((i) => i.position)}
        boundsPadding={48}
        boundsMaxZoom={9}
        defaultViewport={{ center: [21, 43], zoom: 5 }}
      >
        <MapMarkers
          items={items}
          cluster
          activeId={popup?.kind === "race" ? popup.race.id : undefined}
          clusterLabel={(n) => fill(t.map.cluster, { n })}
          renderItem={({ race, position }) => {
            const bucket = raceBucket(race);
            const isActive = popup?.kind === "race" && popup.race.id === race.id;
            return (
              <MapPin
                variant="dot"
                tone={buckets[bucket].tone}
                active={isActive}
                aria-label={`${race.name}, ${formatDates(race, lang)}, ${t.buckets[bucket].label}`}
                onClick={() =>
                  isActive
                    ? close()
                    : setPopup({ kind: "race", race, position })
                }
              />
            );
          }}
          renderCluster={({ items: clusterItems, position, zoomIn }) => {
            const isActive =
              popup?.kind === "cluster" &&
              popup.position[0] === position[0] &&
              popup.position[1] === position[1];
            return (
              <MapPin
                variant="pill"
                tone="neutral"
                active={isActive}
                onClick={() =>
                  isActive
                    ? close()
                    : setPopup({
                        kind: "cluster",
                        races: clusterItems.map((i) => i.race),
                        position: position as [number, number],
                        zoomIn,
                      })
                }
              >
                {clusterItems.length}
              </MapPin>
            );
          }}
        />

        {popup?.kind === "race" && (
          <MapPopup position={popup.position} onClose={close} gap={48} className="race-map-popup">
            <RacePopup race={popup.race} onClose={close} />
          </MapPopup>
        )}

        {popup?.kind === "cluster" && (
          <MapPopup position={popup.position} onClose={close} gap={48} className="race-map-popup">
            <ClusterPopup
              races={popup.races}
              zoomIn={() => { popup.zoomIn(); close(); }}
              onClose={close}
            />
          </MapPopup>
        )}
      </TrailMap>
    </Column>
  );

  if (hero) return map;

  return (
    <Column gap="8">
      {map}
      <Column gap="8" paddingTop="4">
        <Text textVariant="body-default-s" onBackground="neutral-weak" marginX="4">
          {t.map.hint}
        </Text>
        <DistanceLegend />
      </Column>
    </Column>
  );
}
