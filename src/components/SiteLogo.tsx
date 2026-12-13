import { Logo, Row, SmartLink } from "@once-ui-system/core";
import type { CSSProperties } from "react";
import { app } from "../resources/app";

/**
 * The site mark: a triangle with soft corners in the brand colour. It reads
 * the live theme variable, so it follows the light/dark switch and the palette
 * picked in the account menu (aqua or sand) straight away.
 */
const COLOR = "var(--brand-solid-strong)";

/** Corner points in a 32×32 box, and how far the rounding starts from each corner. */
const CORNERS: [number, number][] = [[16, 5], [28.5, 26.5], [3.5, 26.5]];
const ROUND = 4;

/** A closed path through the corners, each corner rounded with a curve through it. */
function roundedTriangle(): string {
  const toward = ([x1, y1]: number[], [x2, y2]: number[], d: number) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    return [x1 + ((x2 - x1) * d) / len, y1 + ((y2 - y1) * d) / len].map((n) => n.toFixed(2)).join(" ");
  };
  const n = CORNERS.length;
  return (
    CORNERS.map((p, i) => {
      const prev = CORNERS[(i + n - 1) % n];
      const next = CORNERS[(i + 1) % n];
      return `${i === 0 ? "M" : "L"} ${toward(p, prev, ROUND)} Q ${p.join(" ")} ${toward(p, next, ROUND)}`;
    }).join(" ") + " Z"
  );
}
const PATH = roundedTriangle();

/** The wordmark's stroke, measured from the "l": 2 px at the header size, 3.1 px at the footer's. */
const STROKE = { s: 2, m: 3.1 } as const;

/**
 * The triangle on its own, for covers, thumbnails and the login card. The line
 * keeps the header's ratio (2 px at 24 px) unless a stroke is given.
 */
export function TriangleMark({
  size,
  variant = "outline",
  stroke = size / 12,
  style,
}: {
  size: number;
  variant?: "outline" | "solid";
  stroke?: number;
  style?: CSSProperties;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false" overflow="visible" style={style}>
      {variant === "outline" ? (
        // non-scaling-stroke keeps the line at real pixels, so it matches the letters exactly.
        <path d={PATH} fill="none" stroke={COLOR} strokeWidth={stroke} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      ) : (
        <path d={PATH} fill={COLOR} />
      )}
    </svg>
  );
}

export function SiteLogo({
  href,
  size = "s",
  variant = "outline",
  style,
}: {
  href: string;
  size?: "s" | "m";
  variant?: "outline" | "solid";
  style?: CSSProperties;
}) {
  const px = size === "s" ? 24 : 28;
  return (
    <SmartLink href={href} unstyled aria-label={app.name}>
      <Row gap="4" vertical="center">
        <TriangleMark size={px} variant={variant} stroke={STROKE[size]} />
        <Logo text={app.name} size={size} style={style} />
      </Row>
    </SmartLink>
  );
}
