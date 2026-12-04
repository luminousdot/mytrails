import type { OnceUIDataStyleConfig, OnceUIStyleConfig } from "@once-ui-system/core";

// The My Trails palette (4 Dec 2026): black ink on chalk paper, olive for the
// solids and links, sage as the one soft accent, and greys warmed by sand.
// No blue, red or orange anywhere.
export const style: OnceUIStyleConfig = {
  // Keep "system" so the theme switch works; defaultTheme picks the first visit.
  theme: "system",
  defaultTheme: "system",
  neutral: "custom",
  // Warm stone (sand with less colour), so greys lean warm without turning brown at night.
  neutralSeed: "#9D9B95",
  brand: "custom",
  brandSeed: "#6F7046",
  accent: "custom",
  accentSeed: "#9BAA8E",
  // Chalk by day, warm black by night.
  pageBackground: { light: "#F4F1EA", dark: "#141413" },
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
