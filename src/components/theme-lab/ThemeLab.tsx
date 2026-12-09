"use client";

import {
  Button,
  Column,
  Feedback,
  Heading,
  Input,
  Row,
  SegmentedControl,
  StyleScope,
  type StyleScopeConfig,
  Switch,
  Tag,
  Text,
  useTheme,
} from "@once-ui-system/core";
import {
  StylePanel,
  StylePanelFonts,
  StylePanelRoot,
  type StylePanelFontPair,
  type StylePanelValue,
} from "@once-ui-system/blocks";
import {
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useI18n } from "../../i18n/I18nProvider";
import type { Race } from "../../lib/types";
import {
  dataStyle,
  effects as EFFECTS_NOW,
  style,
  type PageEffects,
} from "../../resources/once-ui.config";
import { PageBackground } from "../PageBackground";
import { ElevationProfile } from "../ElevationProfile";
import { FuelPlan } from "../FuelPlan";
import { RaceList } from "../RaceList";
import { SaveShare } from "../RaceMapHeader";
import { app } from "../../resources/app";
import { EffectsPanel } from "./EffectsPanel";
import { HexField } from "./HexField";

/** Font pairings to compare. `live` is what the site uses now (from the layout's next/font). */
const FONT_PAIRS = [
  {
    value: "live",
    label: "Manrope",
    heading: "var(--font-heading)",
    body: "var(--font-body)",
  },
  {
    value: "barlow",
    label: "Barlow Condensed · Geist",
    heading: "var(--lab-barlow)",
    body: "var(--font-body)",
  },
  {
    value: "grotesk",
    label: "Space Grotesk · Inter",
    heading: "var(--lab-grotesk)",
    body: "var(--lab-inter)",
  },
  {
    value: "fraunces",
    label: "Fraunces · Geist",
    heading: "var(--lab-fraunces)",
    body: "var(--font-body)",
  },
] as const;

/** next/font's family names, for the export. */
const FONT_NAMES: Record<string, { heading: string; body: string }> = {
  live: { heading: "Manrope", body: "Manrope" },
  barlow: { heading: "Barlow_Condensed", body: "Geist" },
  grotesk: { heading: "Space_Grotesk", body: "Inter" },
  fraunces: { heading: "Fraunces", body: "Geist" },
};

/** The theme as it is in once-ui.config.ts: where the lab starts and what Reset goes back to. */
const CURRENT: StylePanelValue = {
  theme: "system",
  brand: style.brand,
  brandSeed: style.brandSeed,
  accent: style.accent,
  accentSeed: style.accentSeed,
  neutral: style.neutral,
  neutralSeed: style.neutralSeed,
  solid: style.solid,
  solidStyle: style.solidStyle,
  border: style.border,
  surface: style.surface,
  transition: style.transition,
  scaling: style.scaling,
  chartMode: dataStyle.mode,
};

type Preset = {
  name: string;
  value: StylePanelValue;
  fonts: string;
  effects?: PageEffects;
  /** Page colours by day and night; the site's own when left out. */
  page?: { light: string; dark: string };
};
const PRESETS_KEY = "mytrails:theme-lab:presets";

/**
 * Built in, always listed. "Mint & aqua" is the site's theme since 9 Dec 2026;
 * the others are black ink on chalk with one quiet accent each (Vlada's picks,
 * 4 Dec 2026). Greys are a warm stone, kept low in colour so
 * dark surfaces don't turn brown.
 */
const CHALK = { light: "#F4F1EA", dark: "#141413" };
const CHALK_STYLE = { solid: "color" as const, solidStyle: "flat" as const };
const quiet = (name: string, seed: string): Preset => ({
  name,
  value: { ...CURRENT, ...CHALK_STYLE, brand: "custom", brandSeed: seed, accent: "custom", accentSeed: seed, neutral: "custom", neutralSeed: "#9D9B95" },
  fonts: "live",
  page: CHALK,
});
const BUILT_IN: Preset[] = [
  { name: "Mint & aqua", value: CURRENT, fonts: "live", page: CHALK },
  quiet("Olive", "#6F7046"),
  quiet("Sage", "#9BAA8E"),
  quiet("Sand", "#CDBF9F"),
  {
    name: "Black & chalk",
    value: { ...CURRENT, ...CHALK_STYLE, brand: "custom", brandSeed: "#1A1917", accent: "custom", accentSeed: "#1A1917", neutral: "custom", neutralSeed: "#8A8780" },
    fonts: "live",
    page: { light: "#F4F1EA", dark: "#111111" },
  },
];

/** Presets live in this browser's localStorage; read through a tiny external store so SSR sees none. */
const presetStore = {
  listeners: new Set<() => void>(),
  cache: null as { raw: string | null; list: Preset[] } | null,
  subscribe(fn: () => void) {
    presetStore.listeners.add(fn);
    return () => presetStore.listeners.delete(fn);
  },
  get(): Preset[] {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (presetStore.cache?.raw !== raw) {
      let list: Preset[] = [];
      try {
        list = JSON.parse(raw ?? "[]");
      } catch {}
      presetStore.cache = { raw, list };
    }
    return presetStore.cache.list;
  },
  set(list: Preset[]) {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(list));
    presetStore.listeners.forEach((fn) => fn());
  },
};
const NO_PRESETS: Preset[] = [];

/** Settings that only work on <html>, applied there while the lab is open and put back after. */
const ROOT_ATTRS: [keyof StylePanelValue, string][] = [
  ["scaling", "data-scaling"],
  ["density", "data-density"],
  ["transition", "data-transition"],
  ["bodySize", "data-body-size"],
  ["bodyLineHeight", "data-body-line-height"],
  ["chartMode", "data-viz-style"],
];

/**
 * The theme lab: Once UI's StylePanel on the left, our own screens on the right
 * in light and dark at once, each wrapped in a StyleScope that renders the
 * panel's value. Nothing is written to the site's theme; the result leaves as
 * text for once-ui.config.ts.
 */
export function ThemeLab({
  cards,
  race,
  profile,
}: {
  cards: Race[];
  race: Race | null;
  profile: [number, number][] | null;
}) {
  const { t } = useI18n();
  const l = t.themeLab;
  const [previewQuery, setPreviewQuery] = useState("");
  const filteredCards = cards.filter(card => card.name.toLowerCase().includes(previewQuery.trim().toLowerCase()));
  const [value, setValue] = useState<StylePanelValue>(CURRENT);
  const [fonts, setFonts] = useState<string>("live");
  const [fx, setFx] = useState<PageEffects>(EFFECTS_NOW);
  // The page's own light/dark, so the lab around the previews re-derives its colours too.
  const { resolvedTheme } = useTheme();
  const [page, setPage] = useState<{ light: string; dark: string }>(style.pageBackground as { light: string; dark: string });
  const presets = useSyncExternalStore(
    presetStore.subscribe,
    presetStore.get,
    () => NO_PRESETS,
  );
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);

  // Root-only settings go on <html> while the lab is open.
  useEffect(() => {
    const html = document.documentElement;
    const before = ROOT_ATTRS.map(
      ([, attr]) => [attr, html.getAttribute(attr)] as const,
    );
    for (const [key, attr] of ROOT_ATTRS) {
      const v = value[key];
      if (v != null) html.setAttribute(attr, String(v));
    }
    return () => {
      for (const [attr, old] of before) {
        if (old == null) html.removeAttribute(attr);
        else html.setAttribute(attr, old);
      }
    };
  }, [value]);

  const pair = FONT_PAIRS.find((p) => p.value === fonts) ?? FONT_PAIRS[0];
  const scope = (theme: "light" | "dark"): StyleScopeConfig => ({
    theme,
    brand: value.brand,
    brandSeed: value.brand === "custom" ? value.brandSeed : undefined,
    accent: value.accent,
    accentSeed: value.accent === "custom" ? value.accentSeed : undefined,
    neutral: value.neutral,
    neutralSeed: value.neutral === "custom" ? value.neutralSeed : undefined,
    solid: value.solid,
    solidStyle: value.solidStyle,
    border: value.border,
    surface: value.surface,
    pageBackground: page,
  });
  const exported = useMemo(
    () => exportConfig(value, fonts, fx, page),
    [value, fonts, fx, page],
  );

  const savePresets = presetStore.set;
  const load = (p: Preset) => {
    setValue(p.value);
    setFonts(p.fonts);
    setFx(p.effects ?? EFFECTS_NOW);
    setPage(p.page ?? (style.pageBackground as { light: string; dark: string }));
  };
  const copy = async () => {
    await navigator.clipboard.writeText(exported);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    // The whole lab, controls included, takes the palette being tried, so no
    // button or switch keeps the site's current colour.
    <StyleScope
      config={scope(resolvedTheme === "dark" ? "dark" : "light")}
      fonts={{ heading: pair.heading, body: pair.body, label: pair.body }}
      fillWidth
      direction="column"
      style={solidVars(value) as React.CSSProperties}
    >
    <Column
      fillWidth
      paddingTop="8"
      paddingBottom="48"
      gap="24"
      s={{ gap: "16", paddingBottom: "32" }}
      horizontal="center"
    >
      <Column maxWidth="xl" fillWidth gap="8">
        <Heading as="h1" textVariant="display-strong-s">
          {l.title}
        </Heading>
        <Text
          textVariant="body-default-l"
          onBackground="neutral-medium"
          wrap="pretty"
        >
          {l.lead}
        </Text>
        <Text textVariant="body-default-s" onBackground="neutral-weak">
          {l.onlyYou}
        </Text>
      </Column>

      <Row maxWidth="xl" fillWidth gap="24" vertical="start" m={{ direction: "column", gap: "16" }}>
        {/* The controls: Once UI's panel, our fonts, presets and the export. */}
        <Column
          style={{
            width: "24rem",
            flexShrink: 0,
            position: "sticky",
            top: "5rem",
            maxHeight: "calc(100vh - 6rem)",
            overflowY: "auto",
          }}
          m={{
            style: {
              width: "100%",
              position: "static",
              maxHeight: "none",
              overflowY: "visible",
            },
          }}
        >
          <Column gap="16" style={{ flexShrink: 0 }}>
            <Column border radius="l" background="surface" overflow="hidden">
              <StylePanel
                value={value}
                onValueChange={(next) => setValue(next)}
                customColors={["brand", "accent", "neutral"]}
                size="s"
                stacked
                tiles
                swatches="wrap"
                hints
                padding="16"
              />
            </Column>

            <Column
              border
              radius="l"
              background="surface"
              padding="16"
              gap="12"
            >
              <Column gap="4">
                <Text textVariant="label-strong-s">{l.hexColors}</Text>
                <Text
                  textVariant="body-default-xs"
                  onBackground="neutral-weak"
                  wrap="pretty"
                >
                  {l.hexLead}
                </Text>
              </Column>
              {(
                [
                  ["brand", "brandSeed", l.hexBrand],
                  ["accent", "accentSeed", l.hexAccent],
                  ["neutral", "neutralSeed", l.hexNeutral],
                ] as const
              ).map(([scheme, seed, label]) => (
                <HexField
                  key={scheme}
                  label={label}
                  value={value[scheme] === "custom" ? (value[seed] ?? "") : ""}
                  onChange={(hex) =>
                    setValue({ ...value, [scheme]: "custom", [seed]: hex })
                  }
                />
              ))}
            </Column>

            <Column
              border
              radius="l"
              background="surface"
              padding="16"
              gap="12"
            >
              <StylePanelRoot size="s" stacked>
                <StylePanelFonts
                  label={l.fonts}
                  pairs={FONT_PAIRS.map((p): StylePanelFontPair => ({
                    value: p.value,
                    label: p.label,
                    heading: p.heading,
                  }))}
                  value={fonts}
                  onValueChange={setFonts}
                />
              </StylePanelRoot>
            </Column>

            <Column border radius="l" background="surface" padding="16">
              <EffectsPanel value={fx} onValueChange={setFx} />
            </Column>

            <Column
              border
              radius="l"
              background="surface"
              padding="16"
              gap="12"
            >
              <Text textVariant="label-strong-s">{l.presets}</Text>
              <Row gap="8" wrap>
                {BUILT_IN.map((p) => (
                  <Button key={p.name} size="s" variant="secondary" onClick={() => load(p)}>
                    <Row gap="8" vertical="center">
                      <Row width="12" height="12" radius="full" border style={{ background: p.value.brandSeed }} />
                      {p.name}
                    </Row>
                  </Button>
                ))}
              </Row>
              <Row gap="8" vertical="start" fillWidth s={{ direction: "column" }}>
                <Column flex={1} minWidth="0" fillWidth>
                  <Input
                    id="preset-name"
                    label={l.presetName}
                    value={name}
                    onValueChange={setName}
                  />
                </Column>
                <Button
                  variant="secondary"
                  size="xl"
                  disabled={!name.trim()}
                  onClick={() => {
                    savePresets([
                      ...presets.filter((p) => p.name !== name.trim()),
                      { name: name.trim(), value, fonts, effects: fx, page },
                    ]);
                    setName("");
                  }}
                >
                  {l.save}
                </Button>
              </Row>
              {presets.length === 0 ? (
                <Text textVariant="body-default-s" onBackground="neutral-weak">
                  {l.noPresets}
                </Text>
              ) : (
                <Column gap="4">
                  {presets.map((p) => (
                    <Row
                      key={p.name}
                      gap="8"
                      vertical="center"
                      horizontal="between"
                    >
                      <Text textVariant="body-default-s">{p.name}</Text>
                      <Row gap="4">
                        <Button
                          size="s"
                          variant="tertiary"
                          onClick={() => {
                            load(p);
                          }}
                        >
                          {l.load}
                        </Button>
                        <Button
                          size="s"
                          variant="tertiary"
                          onClick={() =>
                            savePresets(
                              presets.filter((x) => x.name !== p.name),
                            )
                          }
                        >
                          {l.remove}
                        </Button>
                      </Row>
                    </Row>
                  ))}
                </Column>
              )}
              <Row>
                <Button
                  size="s"
                  variant="tertiary"
                  prefixIcon="undo"
                  onClick={() => {
                    setValue(CURRENT);
                    setFonts("live");
                    setFx(EFFECTS_NOW);
                    setPage(style.pageBackground as { light: string; dark: string });
                  }}
                >
                  {l.reset}
                </Button>
              </Row>
            </Column>

            <Column
              border
              radius="l"
              background="surface"
              padding="16"
              gap="12"
            >
              <Row horizontal="between" vertical="center">
                <Text textVariant="label-strong-s">{l.export}</Text>
                <Button
                  size="s"
                  variant="secondary"
                  prefixIcon={copied ? "check" : "copy"}
                  onClick={copy}
                >
                  {copied ? l.copied : l.copy}
                </Button>
              </Row>
              <Text
                textVariant="body-default-xs"
                onBackground="neutral-weak"
                wrap="pretty"
              >
                {l.exportLead}
              </Text>
              <Column
                as="pre"
                padding="12"
                radius="m"
                background="neutral-alpha-weak"
                overflowX="auto"
                margin="0"
              >
                <Text
                  as="code"
                  textVariant="code-default-xs"
                  style={{ whiteSpace: "pre" }}
                >
                  {exported}
                </Text>
              </Column>
            </Column>
          </Column>
        </Column>

        {/* The previews: the same screens, light and dark, in the panel's theme. */}
        <Column flex={1} minWidth="0" fillWidth gap="16">
          <Feedback tone="info" description={l.rootOnly} />
          {(["light", "dark"] as const).map((theme) => (
            <StyleScope
              key={theme}
              config={scope(theme)}
              fonts={{
                heading: pair.heading,
                body: pair.body,
                label: pair.body,
              }}
              fillWidth
              overflow="hidden"
              radius="xl"
              border
              background="page"
              // StyleScope doesn't scope the page colour, so set it here for the preset's paper and night.
              style={{ "--page-background": page[theme], ...solidVars(value) } as React.CSSProperties}
            >
              <PageBackground effects={fx} />
              <Column fillWidth gap="24" padding="24" s={{ padding: "16", gap: "16" }} style={{ zIndex: 1 }}>
                <Tag size="s">{theme === "light" ? l.light : l.dark}</Tag>
                <Row gap="12" wrap horizontal="between" vertical="center" fillWidth>
                  <Text textVariant="heading-strong-m">{app.name}</Text>
                  <Input id={`preview-search-${theme}`} size="s" type="search" label={t.search.open} value={previewQuery} onValueChange={setPreviewQuery} />
                </Row>
                <Column id={`preview-races-${theme}`} fillWidth minWidth="0"><RaceList races={filteredCards} paginated={false} /></Column>
                {race && <Row gap="12" vertical="center" wrap><Text>{race.name}</Text><SaveShare race={race} /></Row>}
                <Row gap="24" m={{ direction: "column" }} vertical="start" fillWidth>
                  {race && (
                    <Column
                      flex={1}
                      minWidth="0"
                      fillWidth
                      background="surface"
                      border
                      radius="l"
                      padding="16"
                    >
                      <FuelPlan race={race} titleVariant="heading-strong-s" />
                    </Column>
                  )}
                  <Column flex={1} minWidth="0" fillWidth gap="16">
                    {race?.profile && profile && (
                      <ElevationProfile
                        points={profile}
                        profile={race.profile}
                      />
                    )}
                    <Controls />
                  </Column>
                </Row>
              </Column>
            </StyleScope>
          ))}
        </Column>
      </Row>
    </Column>
    </StyleScope>
  );
}

/** A sampler of everyday controls, so solids, borders and surfaces show on more than cards. */
function Controls() {
  const { t } = useI18n();
  const l = t.themeLab;
  const [on, setOn] = useState(true);
  const [seg, setSeg] = useState("sr");
  const inputId = useId();
  return (
    <Column gap="12" background="surface" border radius="l" padding="16">
      <Text textVariant="label-strong-s">{l.previewControls}</Text>
      <Row gap="8" wrap>
        <Button size="m" arrowIcon>
          {l.samplePrimary}
        </Button>
        <Button size="m" variant="secondary">
          {l.sampleSecondary}
        </Button>
        <Button size="m" variant="tertiary">
          {l.sampleTertiary}
        </Button>
      </Row>
      <Input id={inputId} label={l.sampleInput} />
      <Switch checked={on} onCheckedChange={setOn} label={l.sampleSwitch} />
      <Row gap="8" vertical="center" wrap>
        <SegmentedControl
          aria-label={t.nav.language}
          fillWidth={false}
          compact
          value={seg}
          onValueChange={setSeg}
          buttons={[
            { value: "sr", label: "SR" },
            { value: "en", label: "EN" },
          ]}
        />
        <Tag tone="brand">{l.sampleTag}</Tag>
        <Tag tone="accent">ITRA 2</Tag>
        <Tag>10 km</Tag>
      </Row>
      <Feedback tone="warning" description={l.sampleFeedback} />
    </Column>
  );
}

/** The panel's value as the style block of once-ui.config.ts (and the fonts, as a note). */
/**
 * The site's custom brand pins its solids on <html> as fixed colours, and
 * StyleScope only reads those names, so inside a scope buttons, switches,
 * sliders and tinted fills would keep the site's colour. Point them back at the scope's own scale.
 */
function solidVars(v: StylePanelValue): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [kind, on, seed] of [
    ["brand", v.brand === "custom", v.brandSeed],
    ["accent", v.accent === "custom", v.accentSeed],
  ] as const) {
    out[`--scheme-${kind}-solid-medium`] = `var(--scheme-${kind}-500)`;
    out[`--scheme-${kind}-solid-strong`] = `var(--scheme-${kind}-${on ? 500 : 600})`;
    const ink = on && seed && isLight(seed) ? "var(--static-black)" : "var(--static-white)";
    out[`--scheme-${kind}-on-solid-strong`] = ink;
    out[`--scheme-${kind}-on-solid-medium`] = ink;
    for (const a of [15, 30, 50])
      out[`--scheme-${kind}-600-${a}`] = `color-mix(in oklch, var(--scheme-${kind}-600) ${a}%, transparent)`;
  }
  return out;
}

/** Whether black text reads better than white on this hex colour. */
function isLight(hex: string): boolean {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4;
}

function exportConfig(
  v: StylePanelValue,
  fonts: string,
  fx: PageEffects,
  page: { light: string; dark: string },
): string {
  const q = (s: unknown) => JSON.stringify(s);
  const lines = [
    "export const style: OnceUIStyleConfig = {",
    `  theme: "system",`,
    `  defaultTheme: ${q(style.defaultTheme ?? "system")},`,
    `  neutral: ${q(v.neutral)},`,
    ...(v.neutral === "custom" && v.neutralSeed
      ? [`  neutralSeed: ${q(v.neutralSeed)},`]
      : []),
    `  brand: ${q(v.brand)},`,
    ...(v.brand === "custom" && v.brandSeed
      ? [`  brandSeed: ${q(v.brandSeed)},`]
      : []),
    `  accent: ${q(v.accent)},`,
    ...(v.accent === "custom" && v.accentSeed
      ? [`  accentSeed: ${q(v.accentSeed)},`]
      : []),
    `  pageBackground: ${q(page).replace(/"(light|dark)":/g, "$1: ")},`,
    `  solid: ${q(v.solid)},`,
    `  solidStyle: ${q(v.solidStyle)},`,
    `  border: ${q(v.border)},`,
    `  surface: ${q(v.surface)},`,
    `  transition: ${q(v.transition)},`,
    `  scaling: ${q(v.scaling)},`,
    ...(v.density ? [`  density: ${q(v.density)},`] : []),
    ...(v.bodySize ? [`  bodySize: ${q(v.bodySize)},`] : []),
    ...(v.bodyLineHeight ? [`  bodyLineHeight: ${q(v.bodyLineHeight)},`] : []),
    "};",
    "",
    `// dataStyle.mode: ${q(v.chartMode ?? dataStyle.mode)}`,
  ];
  const on = (Object.keys(fx) as (keyof PageEffects)[]).filter(
    (k) => fx[k].display,
  );
  if (on.length > 0 || JSON.stringify(fx) !== JSON.stringify(EFFECTS_NOW)) {
    lines.push(
      "",
      `export const effects: PageEffects = ${JSON.stringify(fx, null, 2).replace(/"([a-zA-Z]+)":/g, "$1:")};`,
    );
  }
  if (fonts !== "live") {
    const f = FONT_NAMES[fonts];
    lines.push(
      `// Fonts (src/app/[lang]/layout.tsx): heading ${f.heading}, body and label ${f.body}`,
    );
  }
  return lines.join("\n");
}
