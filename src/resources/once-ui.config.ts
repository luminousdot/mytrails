import type { OnceUIDataStyleConfig, OnceUIStyleConfig, Opacity, StaticSpacingToken } from "@once-ui-system/core";

// The mytrail.run look (adopted 9 Dec 2026 from the foo redesign): Once UI's
// mint neutrals with aqua for the solids, links and accent, on chalk by day
// and warm black by night. No red, orange or blue. Fonts are set in the
// [lang] layout (Manrope). Component borders are removed in custom.css.
export const style: OnceUIStyleConfig = {
  // Keep "system" so the theme switch works; defaultTheme picks the first visit.
  theme: "system",
  defaultTheme: "dark",
  neutral: "mint",
  brand: "aqua",
  accent: "aqua",
  pageBackground: { light: "#F4F1EA", dark: "#141413" },
  solid: "color",
  solidStyle: "glow",
  border: "conservative",
  surface: "translucent",
  transition: "all",
  scaling: "110",
  density: "normal",
  // The sand palette's seeds (4 Dec 2026), always loaded so the palette
  // switch in the account menu can flip to it without a flash. They only
  // apply while brand/accent/neutral are "custom" (see `palettes` below).
  brandSeed: "#CDBF9F",
  accentSeed: "#CDBF9F",
  neutralSeed: "#9D9B95",
};

/**
 * The colour palettes a visitor can pick in the account menu (9 Dec 2026, so
 * Vlada can compare). "aqua" is the site's own; "sand" is the 4 Dec palette:
 * warm stone greys with sand solids, flat buttons and spacious controls.
 * Once UI stores the choice with the rest of the style, in localStorage.
 */
export const palettes = {
  aqua: { brand: "aqua", accent: "aqua", neutral: "mint", solidStyle: "glow", density: "normal" },
  sand: { brand: "custom", accent: "custom", neutral: "custom", solidStyle: "flat", density: "spacious" },
} as const satisfies Record<string, Partial<OnceUIStyleConfig>>;
export type Palette = keyof typeof palettes;

export const dataStyle: OnceUIDataStyleConfig = {
  variant: "gradient",
  mode: "categorical",
  height: 24,
  axis: { stroke: "var(--neutral-alpha-weak)" },
  tick: { fill: "var(--neutral-on-background-weak)", fontSize: 11, line: false },
};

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
  mask: { display: true, cursor: false, x: "50%", y: "44%", radius: "100svh" },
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
  dots: { display: true, opacity: 50, color: "brand-alpha-strong", size: "32" },
  grid: { display: false, opacity: 100, color: "neutral-alpha-weak", width: "32px", height: "32px" },
  lines: { display: false, opacity: 100, color: "neutral-alpha-weak", size: "16", thickness: 1, angle: 45 },
};
