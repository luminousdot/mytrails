import type { OnceUIDataStyleConfig, OnceUIStyleConfig, Opacity, StaticSpacingToken } from "@once-ui-system/core";

// The mytrail.run palette (4 Dec 2026, picked in the theme lab): black ink on
// chalk paper, sand for the solids, links and the one accent, and greys warmed
// by sand. No blue, red or orange anywhere.
export const style: OnceUIStyleConfig = {
  // Keep "system" so the theme switch works; defaultTheme picks the first visit:
  // dark by default (4 Dec 2026), until the visitor picks another.
  theme: "system",
  defaultTheme: "dark",
  neutral: "custom",
  // Warm stone (sand with less colour), so greys lean warm without turning brown at night.
  neutralSeed: "#9D9B95",
  brand: "custom",
  brandSeed: "#CDBF9F",
  accent: "custom",
  accentSeed: "#CDBF9F",
  // Chalk by day, warm black by night.
  pageBackground: { light: "#F4F1EA", dark: "#141413" },
  solid: "color",
  solidStyle: "flat",
  border: "conservative",
  surface: "translucent",
  transition: "all",
  scaling: "110",
  density: "spacious",
};

export const dataStyle: OnceUIDataStyleConfig = {
  variant: "gradient",
  mode: "divergent",
  height: 24,
  axis: { stroke: "var(--neutral-alpha-weak)" },
  tick: { fill: "var(--neutral-on-background-weak)", fontSize: 11, line: false },
};

/**
 * The page background: Once UI's Background layers (gradient, dots, grid,
 * lines) behind every page, with an optional mask that fades them out. Try
 * them in the theme lab (/theme) and paste its export here. Now: a soft sand
 * glow from the top of the page.
 */
type Pct = `${number}%`;

export type PageEffects = {
  mask: { display: boolean; cursor: boolean; x: Pct; y: Pct; radius: `${number}svh` };
  gradient: {
    display: boolean;
    opacity: Opacity;
    x: Pct;
    y: Pct;
    width: Pct;
    height: Pct;
    tilt: number;
    colorStart: string;
    colorEnd: string;
  };
  dots: { display: boolean; opacity: Opacity; color: string; size: StaticSpacingToken };
  grid: { display: boolean; opacity: Opacity; color: string; width: `${number}px`; height: `${number}px` };
  lines: {
    display: boolean;
    opacity: Opacity;
    color: string;
    size: StaticSpacingToken;
    thickness: number;
    angle: number;
  };
};

export const effects: PageEffects = {
  mask: { display: false, cursor: false, x: "50%", y: "0%", radius: "100svh" },
  gradient: {
    display: true,
    opacity: 100,
    x: "50%",
    y: "0%",
    width: "100%",
    height: "60%",
    tilt: 0,
    colorStart: "brand-alpha-medium",
    colorEnd: "static-transparent",
  },
  dots: { display: false, opacity: 40, color: "brand-alpha-strong", size: "24" },
  grid: { display: false, opacity: 100, color: "neutral-alpha-weak", width: "32px", height: "32px" },
  lines: { display: false, opacity: 100, color: "neutral-alpha-weak", size: "16", thickness: 1, angle: 45 },
};
