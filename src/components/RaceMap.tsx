"use client";

import { Column, Text } from "@once-ui-system/core";
import { Map as TrailMap, MapMarkers, MapPin } from "@once-ui-system/core/map";
import { useMemo } from "react";
import { buckets, formatDates, raceBucket } from "../lib/race-utils";
import { fill, localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";
import { DistanceLegend } from "./DistanceLegend";

export function RaceMap({ races, hero }: { races: Race[]; hero?: boolean }) {
  const { lang, t } = useI18n();
  const items = useMemo(
    () => races.map((race) => ({ id: race.id, race, position: [race.lng, race.lat] as [number, number] })),
    [races],
  );

  const map = (
    <Column height={hero ? "100%" : "40rem"} fill={hero} s={hero ? undefined : { height: "28rem" }} radius={hero ? "none" : "l"} border={!hero} overflow="hidden">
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
          clusterLabel={(n) => fill(t.map.cluster, { n })}
          renderItem={({ race }) => {
            const bucket = raceBucket(race);
            return (
              <MapPin
                variant="dot"
                tone={buckets[bucket].tone}
                href={localePath(lang, `/races/${race.slug}`)}
                aria-label={`${race.name}, ${formatDates(race, lang)}, ${t.buckets[bucket].label}`}
              />
            );
          }}
        />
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
