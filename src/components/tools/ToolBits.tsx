"use client";

import { Card, Column, Grid, Icon, Input, Media, Row, Select, Text, ToggleButton, type IconName } from "@once-ui-system/core";
import { useMemo } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatDates, formatGain, formatKm } from "../../lib/race-utils";
import { hm, mss, type Estimate } from "../../lib/trail-tools";
import type { Race, RaceDistance } from "../../lib/types";
import { TOOL_PATHS, type ToolName } from "../../lib/tool-inputs";
import { sizedToolPhoto, toolPhoto } from "../../lib/tool-photos";

/** Tools with an email report (ToolName), plus the ones without. */
export type ToolKey = ToolName | "strength";

export const TOOLS: { key: ToolKey; path: string; icon: IconName; group: "race" | "plan" }[] = [
  { key: "predictor", path: TOOL_PATHS.predictor, icon: "trendUp", group: "race" },
  { key: "pace", path: TOOL_PATHS.pace, icon: "time", group: "race" },
  { key: "nutrition", path: TOOL_PATHS.nutrition, icon: "food", group: "plan" },
  { key: "season", path: TOOL_PATHS.season, icon: "calendar", group: "plan" },
  { key: "shoes", path: TOOL_PATHS.shoes, icon: "shoe", group: "plan" },
  { key: "strength", path: "/tools/leg-strength", icon: "dumbbell", group: "plan" },
];

/** A card per tool, linking to its page. */
export function ToolCards({ only, columns }: { only?: "race" | "plan"; columns?: "2" | "3" | "5" }) {
  const { lang, t } = useI18n();
  const list = only ? TOOLS.filter((x) => x.group === only) : TOOLS;
  return (
    <Grid columns={columns ?? (list.length === 2 || list.length === 4 ? "2" : list.length === 3 || list.length === 6 ? "3" : "5")} gap="16" m={{ columns: "2" }} s={{ columns: "1" }} fillWidth>
      {list.map((tool) => (
        <Card key={tool.key} href={localePath(lang, tool.path)} direction="column" padding="20" gap="16" radius="l" fill>
          <Row width="40" height="40" radius="m" background="brand-alpha-weak" center>
            <Icon name={tool.icon} onBackground="brand-strong" />
          </Row>
          <Column gap="4">
            <Text textVariant="heading-strong-s" onBackground="neutral-strong">{t.tools[tool.key].title}</Text>
            <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">{t.tools[tool.key].short}</Text>
          </Column>
        </Card>
      ))}
    </Grid>
  );
}

/**
 * Link-preview cards for the other tools, laid out like Once UI's OgCard:
 * the tool's photo, a small line with its icon and group, then the title.
 * Built by hand because OgCard draws borders, which the brand doesn't use.
 */
export function ToolPhotoCards({ except, columns = "2" }: { except?: ToolKey; columns?: "2" | "3" }) {
  const { lang, t } = useI18n();
  const list = TOOLS.filter((x) => x.key !== except);
  return (
    <Grid columns={columns} gap="16" m={{ columns: "2" }} s={{ columns: "1" }} fillWidth>
      {list.map((tool) => {
        const photo = toolPhoto(tool.key);
        return (
          <Card key={tool.key} className="tool-photo-card" href={localePath(lang, tool.path)} direction="column" radius="l" padding="4" fill>
            {photo && (
              <Media
                src={sizedToolPhoto(photo, 800)}
                alt=""
                aspectRatio="16 / 9"
                radius="l"
                sizes="(max-width: 768px) 100vw, 400px"
                style={{ background: photo.color }}
              />
            )}
            <Column fillWidth paddingX="16" paddingY="16" gap="8">
              <Row gap="8" vertical="center">
                <Icon name={tool.icon} size="xs" onBackground="brand-strong" />
                <Text textVariant="label-default-s" onBackground="neutral-weak">
                  {tool.group === "race" ? t.tools.groupRace : t.tools.groupPlan}
                </Text>
              </Row>
              <Text textVariant="heading-default-s" onBackground="neutral-strong">{t.tools[tool.key].title}</Text>
            </Column>
          </Card>
        );
      })}
    </Grid>
  );
}

/**
 * Side navigation on a tool page, after Once UI's Forum1 block:
 * the tools in their two groups, with the open one selected.
 */
export function ToolSideNav({ current }: { current: ToolKey }) {
  const { lang, t } = useI18n();
  const groups = [
    { key: "race", label: t.tools.groupRace },
    { key: "plan", label: t.tools.groupPlan },
  ] as const;
  return (
    <Column as="nav" aria-label={t.tools.allTools} fillWidth gap="8">
      {groups.map((group) => (
        <Column key={group.key} fillWidth paddingY="8" gap="12">
          <Text onBackground="neutral-weak" marginLeft="12" textVariant="label-default-s">
            {group.label}
          </Text>
          <Column fillWidth gap="4">
            {TOOLS.filter((x) => x.group === group.key).map((tool) => (
              <ToggleButton
                key={tool.key}
                fillWidth
                horizontal="start"
                href={localePath(lang, tool.path)}
                selected={tool.key === current}
                aria-current={tool.key === current ? "page" : undefined}
              >
                <Row vertical="center" gap="12">
                  <Icon size="xs" name={tool.icon} onBackground={tool.key === current ? "brand-strong" : "neutral-weak"} />
                  <Text textVariant="label-default-s" onBackground={tool.key === current ? "neutral-strong" : "neutral-medium"}>
                    {t.tools[tool.key].title}
                  </Text>
                </Row>
              </ToggleButton>
            ))}
          </Column>
        </Column>
      ))}
    </Column>
  );
}

export const CUSTOM = "custom";

/** A typical trail race to start a tool on (20–60 km with climb data), not whatever is first. */
export function typicalRace(races: Race[]): Race | undefined {
  return races.find((r) => {
    const d = r.distances[0];
    return (d?.distance_km ?? 0) >= 20 && (d?.distance_km ?? 0) <= 60 && d?.elevation_gain_m;
  }) ?? races[0];
}

/**
 * Pick a race from the calendar and one of its distances, or "my own course".
 * `slug` is a race slug or CUSTOM.
 */
export function RacePicker({
  id,
  races,
  slug,
  dist,
  onChange,
  allowCustom = true,
}: {
  id: string;
  races: Race[];
  slug: string;
  dist: number;
  onChange: (slug: string, dist: number) => void;
  allowCustom?: boolean;
}) {
  const { lang, t } = useI18n();
  const race = races.find((r) => r.slug === slug);
  const options = useMemo(
    () => [
      ...(allowCustom ? [{ value: CUSTOM, label: t.tools.customCourse }] : []),
      ...races.map((r) => ({ value: r.slug, label: r.name, description: `${formatDates(r, lang, false, true)} · ${r.city ?? r.country}` })),
    ],
    [races, lang, t, allowCustom],
  );
  return (
    <Row gap="12" fillWidth s={{ direction: "column" }}>
      <Column flex={2} minWidth="0">
        <Select
          id={`${id}-race`}
          className="interactive-field"
          focusRing
          searchable
          label={t.tools.pickRace}
          value={slug}
          options={options}
          onValueChange={(v) => onChange(v as string, 0)}
        />
      </Column>
      {race && race.distances.length > 1 && (
        <Column flex={1} minWidth="0">
          <Select
            id={`${id}-dist`}
            className="interactive-field"
            focusRing
            label={t.tools.pickDistance}
            value={String(dist)}
            options={race.distances.map((d, i) => ({ value: String(i), label: distanceLabel(d, lang) }))}
            onValueChange={(v) => onChange(slug, Number(v))}
          />
        </Column>
      )}
    </Row>
  );
}

function distanceLabel(d: RaceDistance, lang: "en" | "sr") {
  return [formatKm(d.distance_km, lang), d.elevation_gain_m != null ? formatGain(d.elevation_gain_m, lang) : null].filter(Boolean).join(" · ");
}

/** A text field for a clock value ("6:30"), with its own error text. */
export function ClockField({
  id,
  label,
  value,
  onChange,
  error,
  description,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  description?: string;
}) {
  return (
    <Input
      id={id}
      className="interactive-field"
      focusRing
      inputMode="decimal"
      label={label}
      value={value}
      onValueChange={onChange}
      error={Boolean(error)}
      errorMessage={error}
      description={description}
    />
  );
}

/** Likely finish large, the good and tough days either side. Times in minutes. */
export function EstimateTiles({ estimate, km }: { estimate: Estimate; km: number }) {
  const { lang, t } = useI18n();
  const tile = (label: string, min: number, strong = false) => (
    <Column
      flex={strong ? 2 : 1}
      minWidth="0"
      padding="20"
      radius="l"
      gap="4"
      background={strong ? "brand-alpha-weak" : "surface"}
    >
      <Text textVariant="label-default-s" onBackground={strong ? "brand-strong" : "neutral-medium"}>{label}</Text>
      <Text textVariant={strong ? "display-strong-s" : "heading-strong-l"} onBackground="neutral-strong">{hm(min)}</Text>
      <Text textVariant="body-default-s" onBackground="neutral-weak">
        {t.tools.perKm.replace("{pace}", mss(min / km))}
      </Text>
    </Column>
  );
  return (
    <Column gap="8" fillWidth>
      <Row gap="8" fillWidth s={{ direction: "column" }}>
        {tile(t.tools.good, estimate.good)}
        {tile(t.tools.likely, estimate.likely, true)}
        {tile(t.tools.tough, estimate.tough)}
      </Row>
      <Text textVariant="body-default-s" onBackground="neutral-weak">
        {t.tools.effortKm}: {formatKm(estimate.effortKm, lang)} · {t.tools.estimate}
      </Text>
    </Column>
  );
}
