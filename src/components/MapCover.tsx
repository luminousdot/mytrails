import { Column, Media, Row, Text } from "@once-ui-system/core";
import type { Race } from "../lib/types";

// A static map from raster tiles, not a live Map: dozens of cards would each
// need a WebGL context, and browsers stop at around sixteen.
const ZOOM = 10;
// A drawn course should fit in about this much of a card (160px tall).
const FIT_W = 260;
const FIT_H = 120;
const TILE = 256;
const COLS = 6;
/** Wide covers (a featured card across the page) need more tiles to reach both edges. */
const WIDE_COLS = 9;
const ROWS = 3;

// Esri's grey canvas basemaps: no API key, a light and a dark style, quiet enough to sit under text.
const styles = {
  light: "World_Light_Gray_Base",
  dark: "World_Dark_Gray_Base",
} as const;

/** Web Mercator: a [lng, lat] point in pixels of the world at zoom 0 (256px wide). */
function project([lng, lat]: [number, number]): [number, number] {
  const rad = (lat * Math.PI) / 180;
  return [
    ((lng + 180) / 360) * TILE,
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * TILE,
  ];
}

/**
 * The start area as a map, centred on the race's pin; with the race's course
 * drawn on it when we have the route, zoomed so the course fits. Fills its parent.
 */
export function MapCover({ race, wide = false }: { race: Race; wide?: boolean }) {
  const cols = wide ? WIDE_COLS : COLS;
  const track =
    race.track && race.track.length > 1 ? race.track.map(project) : null;
  let zoom = ZOOM;
  let centre = project([race.lng, race.lat]);
  if (track) {
    const xs = track.map((p) => p[0]);
    const ys = track.map((p) => p[1]);
    const [x0, x1, y0, y1] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    centre = [(x0 + x1) / 2, (y0 + y1) / 2];
    const fit = Math.min(
      Math.log2(FIT_W / Math.max(x1 - x0, 1e-9)),
      Math.log2(FIT_H / Math.max(y1 - y0, 1e-9)),
    );
    zoom = Math.max(8, Math.min(15, Math.floor(fit)));
  }
  const n = 2 ** zoom;
  const x = centre[0] * n;
  const y = centre[1] * n;
  const tx0 = Math.floor(x / TILE) - Math.floor(cols / 2);
  const ty0 = Math.floor(y / TILE) - Math.floor(ROWS / 2);
  // Where the race sits inside the mosaic; the mosaic is shifted so that point is the cover's centre.
  const offsetX = x - tx0 * TILE;
  const offsetY = y - ty0 * TILE;

  const tiles = Array.from({ length: cols * ROWS }, (_, i) => {
    const tx = (((tx0 + (i % cols)) % n) + n) % n;
    const ty = ty0 + Math.floor(i / cols);
    return { key: `${tx}-${ty}`, tx, ty };
  });

  return (
    <Column
      fill
      overflow="hidden"
      background="neutral-alpha-weak"
      aria-hidden
      // 50cqw/50cqh below are half this box, wherever it is used.
      style={{ containerType: "size" }}
    >
      {(Object.keys(styles) as (keyof typeof styles)[]).map((scheme) => (
        <Row
          key={scheme}
          showIn={scheme}
          position="absolute"
          top="0"
          left="0"
          style={{
            width: cols * TILE,
            height: ROWS * TILE,
            flexWrap: "wrap",
            // Rounded so the server and the browser print the same number (no hydration mismatch).
            transform: `translate(calc(50cqw - ${offsetX.toFixed(1)}px), calc(50cqh - ${offsetY.toFixed(1)}px))`,
          }}
        >
          {tiles.map((t) => (
            <Column
              key={t.key}
              width={`${TILE}px`}
              height={`${TILE}px`}
              flex={0}
              style={{ flexShrink: 0 }}
            >
              <Media
                src={`https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${styles[scheme]}/MapServer/tile/${zoom}/${t.ty}/${t.tx}`}
                alt=""
                unoptimized
                style={{ width: TILE, height: TILE }}
              />
            </Column>
          ))}
        </Row>
      ))}
      {track ? (
        // The course, in the same pixel space as the tiles, with the start marked.
        <svg
          width={cols * TILE}
          height={ROWS * TILE}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "none",
            transform: `translate(calc(50cqw - ${offsetX.toFixed(1)}px), calc(50cqh - ${offsetY.toFixed(1)}px))`,
          }}
        >
          <polyline
            points={track
              .map(
                ([px, py]) =>
                  `${(px * n - tx0 * TILE).toFixed(1)},${(py * n - ty0 * TILE).toFixed(1)}`,
              )
              .join(" ")}
            fill="none"
            stroke="var(--neutral-on-background-strong)"
            strokeWidth={3}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle
            cx={(track[0][0] * n - tx0 * TILE).toFixed(1)}
            cy={(track[0][1] * n - ty0 * TILE).toFixed(1)}
            r={5}
            fill="var(--brand-solid-strong)"
            stroke="var(--neutral-on-background-strong)"
            strokeWidth={2}
          />
        </svg>
      ) : (
        // No course: the start, marked with the brand mark, a branded placeholder for a race with no photo.
        <Row
          position="absolute"
          top="0"
          left="0"
          fill
          center
          pointerEvents="none"
        >
          {(["light", "dark"] as const).map((scheme) => (
            <Media
              key={scheme}
              showIn={scheme}
              src={`/brand/mark-compact-${scheme}.svg`}
              alt=""
              aspectRatio="1 / 1"
              unoptimized
              style={{ width: 32, height: 32 }}
            />
          ))}
        </Row>
      )}
      <Row
        position="absolute"
        bottom="0"
        right="0"
        paddingX="8"
        paddingY="4"
        background="page"
        topLeftRadius="s"
      >
        <Text textVariant="label-default-xs" onBackground="neutral-weak">
          © Esri, HERE, Garmin, OpenStreetMap
        </Text>
      </Row>
    </Column>
  );
}
