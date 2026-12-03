import type { OnceUIDataStyleConfig, OnceUIStyleConfig, Opacity, StaticSpacingToken } from "@once-ui-system/core";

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

/**
 * The page background: Once UI's Background layers (gradient, dots, grid,
 * lines) behind every page, with an optional mask that fades them out. All
 * off for now; try them in the theme lab (/theme) and paste its export here.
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
    display: false,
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
