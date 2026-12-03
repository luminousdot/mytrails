import type { OnceUIDataStyleConfig, OnceUIStyleConfig } from "@once-ui-system/core";

// The My Trails brand (Figma "BetaBlok" file, Logo page): night navy ink, chalk
// paper and an amber shade on the mountain's sunlit side. Amber carries the
// solids because it reads on chalk and on dusk alike; navy stays the ink.
export const style: OnceUIStyleConfig = {
  // Keep "system" so the theme switch works; defaultTheme picks the first visit.
  theme: "system",
  defaultTheme: "system",
  neutral: "custom",
  // The mark's slate shade, so greys lean the same cool way as the ink.
  neutralSeed: "#8C97A8",
  brand: "custom",
  brandSeed: "#EDA321",
  accent: "blue",
  // Chalk by day, dusk by night: the logo page's two backgrounds.
  pageBackground: { light: "#F4F1EA", dark: "#12161D" },
  solid: "color",
  solidStyle: "flat",
  border: "conservative",
  surface: "filled",
  transition: "all",
  scaling: "100",
};

export const dataStyle: OnceUIDataStyleConfig = {
  variant: "gradient",
  mode: "categorical",
  height: 24,
  axis: { stroke: "var(--neutral-alpha-weak)" },
  tick: { fill: "var(--neutral-on-background-weak)", fontSize: 11, line: false },
};
