"use client";

import { Mascot, useTheme } from "@once-ui-system/core";
import type { ComponentProps } from "react";
import { useI18n } from "../i18n/I18nProvider";

// Summi (Sami in Serbian, from summit), the My Trails mascot: Once UI's Mascot shaped as a mountain.
// A soft triangle in the Mascot's 200 × 200 box, with a snow cap as a layer
// clipped to the body, so it moves and squashes with it.
const BODY =
  "M 88 30 Q 100 12 112 30 L 186 158 Q 194 176 174 178 L 26 178 Q 6 176 14 158 Z";
const SNOW = "M 46 80 L 154 80 L 100 0 Z M 66 80 L 78 93 L 90 80 L 100 96 L 110 80 L 122 93 L 134 80 Z";

// Navy with chalk snow by day; slate with chalk snow at dusk, so it stands
// apart from the dark page. Eyes in the opposite colour.
const BODY_COLOR = { light: "#051831", dark: "#8C97A8" } as const;
// On the chalk page, chalk snow would vanish; light mode gets a pale slate cap.
const SNOW_COLOR = { light: "#C9D1DC", dark: "#F4F1EA" } as const;
const EYE_COLOR = { light: "#F4F1EA", dark: "#12161D" } as const;

type SummiProps = Omit<ComponentProps<typeof Mascot>, "bodyPath" | "color" | "layers">;

export function Summi({ size = "m", ...rest }: SummiProps) {
  const { resolvedTheme } = useTheme();
  const { t } = useI18n();
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  return (
    <Mascot
      bodyPath={BODY}
      layers={[{ d: SNOW, fill: SNOW_COLOR[theme], place: "on", clip: true }]}
      color={BODY_COLOR[theme]}
      eyeColor={EYE_COLOR[theme]}
      surface="flat"
      eyes="round"
      eyeSize={0.8}
      eyeSpacing={0.9}
      eyeHeight={0.6}
      mouth="smile"
      personality="calm"
      size={size}
      aria-label={t.mascot.name}
      {...rest}
    />
  );
}
