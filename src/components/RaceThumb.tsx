"use client";

import { Column, Media, Row } from "@once-ui-system/core";
import { useEffect, useState } from "react";
import type { Race } from "../lib/types";

const SIZE = 56;
const TILE = 256;

/** Web Mercator at zoom 0, in pixels of a 256px world. */
function project([lng, lat]: [number, number]): [number, number] {
  const rad = (lat * Math.PI) / 180;
  return [
    ((lng + 180) / 360) * TILE,
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * TILE,
  ];
}

/**
 * A small square for a race in a list, picking the same cover the cards do:
 * the race's photo, else its course drawn as a line, else the brand mark.
 * (A map tile of the start reads as a blank grey square at this size.)
 */
export function RaceThumb({ race }: { race: Race }) {
  const url = race.cover?.url;
  // Photos are hotlinked, so wait until one has really loaded.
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

  return (
    <Column
      width={`${SIZE}px`}
      height={`${SIZE}px`}
      radius="m"
      overflow="hidden"
      border
      background="neutral-alpha-weak"
      aria-hidden
      style={{ flexShrink: 0 }}
    >
      {url && loaded === url ? (
        <Media
          src={url}
          alt=""
          unoptimized
          objectFit="cover"
          style={{ width: SIZE, height: SIZE }}
        />
      ) : race.track && race.track.length > 1 ? (
        <Course track={race.track} />
      ) : (
        <Mark />
      )}
    </Column>
  );
}

/** The course scaled into the square, its start marked. */
function Course({ track }: { track: [number, number][] }) {
  const pts = track.map(project);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const span = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1e-9);
  const pad = 8;
  const scale = (SIZE - pad * 2) / span;
  // Centre the shorter side.
  const dx = (SIZE - (Math.max(...xs) - x0) * scale) / 2;
  const dy = (SIZE - (Math.max(...ys) - y0) * scale) / 2;
  const at = ([x, y]: [number, number]) =>
    [(x - x0) * scale + dx, (y - y0) * scale + dy] as const;
  const [sx, sy] = at(pts[0]);
  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <polyline
        points={pts
          .map((p) =>
            at(p)
              .map((v) => v.toFixed(1))
              .join(","),
          )
          .join(" ")}
        fill="none"
        stroke="var(--neutral-on-background-strong)"
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={sx.toFixed(1)}
        cy={sy.toFixed(1)}
        r={3}
        fill="var(--brand-solid-strong)"
      />
    </svg>
  );
}

/** No photo or course: the brand mark, as on the cards' start-area maps. */
function Mark() {
  return (
    <Row fill center>
      {(["light", "dark"] as const).map((scheme) => (
        <Media
          key={scheme}
          showIn={scheme}
          src={`/brand/mark-compact-${scheme}.svg`}
          alt=""
          aspectRatio="1 / 1"
          unoptimized
          style={{ width: 24, height: 24, opacity: 0.6 }}
        />
      ))}
    </Row>
  );
}
