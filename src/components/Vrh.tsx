"use client";

import { Mascot, useTheme } from "@once-ui-system/core";
import type { ComponentProps } from "react";

// Vrh ("peak"), the My Trails mascot: Once UI's Mascot shaped as the logo mark.
// The mark's paths are scaled into the Mascot's 200 × 200 box; the amber shade
// rides on the body as a layer, so it moves and squashes with it.
const BODY =
  "M 21.04 161.50 C 13.03 147.63 8.81 131.90 8.80 115.89 C 8.79 99.88 13.01 84.15 21.01 70.28 C 29.01 56.41 40.52 44.89 54.39 36.88 C 68.26 28.88 83.99 24.66 100.00 24.66 C 116.01 24.66 131.74 28.88 145.61 36.88 C 159.48 44.89 170.99 56.41 178.99 70.28 C 186.99 84.15 191.21 99.88 191.20 115.89 C 191.19 131.90 186.97 147.63 178.96 161.50 L 100.00 82.53 L 21.04 161.50Z";
const SHADE =
  "M 100.00 82.53 L 178.96 161.50 C 174.25 169.53 167.03 175.79 158.42 179.30 C 149.80 182.82 140.26 183.41 131.28 180.97 C 122.29 178.53 114.36 173.20 108.71 165.80 C 103.06 158.41 100.00 149.35 100.00 140.05 V 82.53Z";

// No mouth: the notch under the peak sits where a mouth would go.
// The brand's ink by day and chalk at dusk, with the face in the opposite colour.
const INK = { light: "#051831", dark: "#F4F1EA" } as const;
const FACE = { light: "#F4F1EA", dark: "#12161D" } as const;
const AMBER = "#EDA321";

type VrhProps = Omit<ComponentProps<typeof Mascot>, "bodyPath" | "color" | "layers">;

export function Vrh({ size = "m", ...rest }: VrhProps) {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  return (
    <Mascot
      bodyPath={BODY}
      layers={[{ d: SHADE, fill: AMBER, place: "on" }]}
      color={INK[theme]}
      eyeColor={FACE[theme]}
      surface="flat"
      eyes="round"
      eyeSize={0.8}
      eyeSpacing={0.9}
      eyeHeight={-0.8}
      mouth="none"
      personality="calm"
      size={size}
      aria-label="Vrh"
      {...rest}
    />
  );
}
