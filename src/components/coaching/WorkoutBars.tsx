"use client";

import { Row } from "@once-ui-system/core";
import type { CSSProperties } from "react";
import { fill } from "../../i18n";
import { bars, type Item, type StepKind } from "../../lib/coaching/workout";
import { useWords } from "./useWords";

/** Percent of the chart's height for each effort level, 0 to 5. */
const HEIGHT = [12, 26, 40, 60, 80, 100];

/** Each kind has its own fill as well as its own height, so it reads without colour. */
const FILL: Record<StepKind, string> = {
  run: "var(--brand-solid-strong)",
  warmup: "var(--neutral-alpha-strong)",
  cooldown: "var(--neutral-alpha-strong)",
  recovery: "repeating-linear-gradient(135deg, var(--neutral-alpha-strong) 0 3px, transparent 3px 6px)",
  rest: "var(--neutral-alpha-medium)",
};

/** The shape of a workout: wider is longer, higher is harder, a slope is effort that builds. */
export function WorkoutBars({ items, size = "s" }: { items: Item[]; size?: "s" | "l" }) {
  const { c, line } = useWords();
  return (
    <Row fillWidth vertical="end" gap="2" height={size === "l" ? "72" : "32"} role="img" aria-label={fill(c.shape, { steps: line(items) })}>
      {bars(items).map((b, i) => {
        const height = b.build ? Math.min(100, HEIGHT[b.level] + 20) : HEIGHT[b.level];
        const bar: CSSProperties = {
          flex: `${b.seconds} 1 0`,
          minWidth: 1,
          height: `${height}%`,
          borderRadius: "var(--radius-xs)",
          background: FILL[b.kind],
          clipPath: b.build ? "polygon(0 45%, 100% 0, 100% 100%, 0 100%)" : undefined,
        };
        return <span key={i} style={bar} />;
      })}
    </Row>
  );
}
