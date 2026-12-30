"use client";

import { Row } from "@once-ui-system/core";
import type { CSSProperties } from "react";
import { fill } from "../../i18n";
import { bars, type Item } from "../../lib/coaching/workout";
import { useWords } from "./useWords";
import "./effort.css";

type Bar = ReturnType<typeof bars>[number];

/** Percent of the chart's height for each effort level, 0 to 5. */
const HEIGHT = [12, 26, 40, 60, 80, 100];

const RECOVERY = "repeating-linear-gradient(135deg, var(--neutral-alpha-strong) 0 3px, transparent 3px 6px)";

/** Colour says what a part is for, running by how hard it is. Height says the same, so it reads without colour. */
function paint({ kind, level, build }: Bar): string {
  if (kind === "warmup") return "var(--effort-warmup)";
  if (kind === "cooldown") return "var(--effort-cooldown)";
  if (kind === "recovery") return RECOVERY;
  if (kind === "rest") return "var(--neutral-alpha-medium)";
  if (build) return "linear-gradient(90deg, var(--effort-steady), var(--effort-hard))";
  return level >= 4 ? "var(--effort-hard)" : level === 3 ? "var(--effort-steady)" : "var(--effort-easy)";
}

/** The shape of a workout: wider is longer, higher is harder, a slope is effort that builds. */
export function WorkoutBars({ items, size = "s" }: { items: Item[]; size?: "s" | "l" }) {
  const { c, line } = useWords();
  const parts = bars(items);
  // A run nobody planned has no shape.
  if (!parts.length) return null;
  return (
    <Row fillWidth vertical="end" gap={parts.length > 12 ? "1" : "2"} height={size === "l" ? "72" : "32"} role="img" aria-label={fill(c.shape, { steps: line(items) })}>
      {parts.map((b, i) => {
        const height = b.build ? Math.min(100, HEIGHT[b.level] + 20) : HEIGHT[b.level];
        const bar: CSSProperties = {
          flex: `${b.seconds} 1 0`,
          // Thinner than this, a short stride loses its colour.
          minWidth: 2,
          height: `${height}%`,
          borderRadius: "var(--radius-xs)",
          background: paint(b),
          clipPath: b.build ? "polygon(0 45%, 100% 0, 100% 100%, 0 100%)" : undefined,
        };
        return <span key={i} style={bar} />;
      })}
    </Row>
  );
}
