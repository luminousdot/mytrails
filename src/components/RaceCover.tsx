"use client";

import { Column, Media, Row, SmartLink, Text } from "@once-ui-system/core";
import { useEffect, useState } from "react";
import { fill } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { placePhoto, sized, type PlacePhoto } from "../lib/place-photos";
import type { Race } from "../lib/types";
import { MapCover } from "./MapCover";

/**
 * A race's cover. It fills its parent, which sets the size. In order:
 *
 * 1. our map with the course drawn on it, when we have the track;
 * 2. a high-quality photo of the place from Unsplash (data/place-photos.json);
 * 3. on cards only, the race's own photo from ITRA or its website. Those are
 *    often small or low quality, so `big` covers (heroes, full-width panels)
 *    never use them; they stay at card and avatar size;
 * 4. our map of the start with the mytrail.run mark.
 *
 * Hotlinked photos only replace the map once they have actually loaded.
 */
export function RaceCover({ race, wide = false, big = false }: { race: Race; wide?: boolean; big?: boolean }) {
  const hasTrack = !!race.track && race.track.length > 1;
  const place = hasTrack ? null : placePhoto(race);
  const official = hasTrack || place || big ? undefined : race.cover?.url;
  const url = place ? sized(place, big || wide ? 2400 : 960) : official;

  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    const img = new Image();
    img.onload = () => setLoaded(url);
    img.src = url;
    return () => {
      img.onload = null;
    };
  }, [url]);

  if (!url || loaded !== url) return <MapCover race={race} wide={wide || big} />;

  return (
    <Column fill overflow="hidden" style={place?.color ? { backgroundColor: place.color } : undefined}>
      <Media
        src={url}
        alt={place?.alt ?? ""}
        unoptimized
        objectFit="cover"
        sizes={big ? "100vw" : "(max-width: 768px) 100vw, 33vw"}
        style={{ height: "100%" }}
      />
      {place && <Credit photo={place} links={big} />}
    </Column>
  );
}

/** Unsplash asks for the photographer and Unsplash to be credited. Links only where the cover isn't itself inside a link. */
function Credit({ photo, links }: { photo: PlacePhoto; links: boolean }) {
  const { t } = useI18n();
  const [before, after] = t.common.photoCredit.split("{name}");
  return (
    <Row position="absolute" bottom="8" right="8" paddingX="8" paddingY="2" radius="s" background="overlay" style={{ opacity: 0.85 }}>
      <Text textVariant="label-default-xs" onBackground="neutral-medium">
        {links ? (
          <>
            {before}
            <SmartLink href={photo.profile}>{photo.photographer}</SmartLink>
            {after.replace("Unsplash", "")}
            <SmartLink href={photo.link}>Unsplash</SmartLink>
          </>
        ) : (
          fill(t.common.photoCredit, { name: photo.photographer })
        )}
      </Text>
    </Row>
  );
}
