"use client";

import {
  Column,
  Line,
  Row,
  Select,
  Slider,
  Switch,
  Text,
  type Opacity,
  type StaticSpacingToken,
} from "@once-ui-system/core";
import { useId } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { HexField, normalizeHex } from "./HexField";
import type { PageEffects } from "../../resources/once-ui.config";

/** Theme colours the layers can take. Token names, so they follow brand, accent and neutral as those change. */
const COLORS = [
  "brand-alpha-weak",
  "brand-alpha-medium",
  "brand-alpha-strong",
  "brand-background-strong",
  "accent-alpha-weak",
  "accent-alpha-medium",
  "accent-alpha-strong",
  "accent-background-strong",
  "neutral-alpha-weak",
  "neutral-alpha-medium",
  "neutral-alpha-strong",
  "page-background",
  "static-transparent",
];
const SPACING: StaticSpacingToken[] = [
  "4",
  "8",
  "12",
  "16",
  "24",
  "32",
  "48",
  "64",
];
const num = (s: string) => parseFloat(s);

type Layer = keyof PageEffects;

/**
 * Controls for Once UI's Background layers (gradient, dots, grid, lines) and
 * the mask that fades them. Each layer has an on switch and opens its
 * settings when on.
 */
export function EffectsPanel({
  value,
  onValueChange,
}: {
  value: PageEffects;
  onValueChange: (next: PageEffects) => void;
}) {
  const { t } = useI18n();
  const l = t.themeLab;
  const f = l.fx;
  const set = <K extends Layer>(layer: K, patch: Partial<PageEffects[K]>) =>
    onValueChange({ ...value, [layer]: { ...value[layer], ...patch } });

  const { gradient, dots, grid, lines, mask } = value;
  return (
    <Column gap="12">
      <Column gap="4">
        <Text textVariant="label-strong-s">{l.effects}</Text>
        <Text
          textVariant="body-default-xs"
          onBackground="neutral-weak"
          wrap="pretty"
        >
          {l.effectsLead}
        </Text>
      </Column>

      <LayerToggle
        label={l.layers.gradient}
        on={gradient.display}
        onChange={(display) => set("gradient", { display })}
      />
      {gradient.display && (
        <Column gap="8" paddingLeft="8">
          <Row gap="8" s={{ direction: "column" }}>
            <ColorSelect
              label={f.colorStart}
              value={gradient.colorStart}
              onChange={(colorStart) => set("gradient", { colorStart })}
            />
            <ColorSelect
              label={f.colorEnd}
              value={gradient.colorEnd}
              onChange={(colorEnd) => set("gradient", { colorEnd })}
            />
          </Row>
          <Pct
            label={f.x}
            value={gradient.x}
            onChange={(x) => set("gradient", { x })}
          />
          <Pct
            label={f.y}
            value={gradient.y}
            onChange={(y) => set("gradient", { y })}
          />
          <Pct
            label={f.width}
            value={gradient.width}
            max={200}
            onChange={(width) => set("gradient", { width })}
          />
          <Pct
            label={f.height}
            value={gradient.height}
            max={200}
            onChange={(height) => set("gradient", { height })}
          />
          <Range
            label={f.tilt}
            value={gradient.tilt}
            min={-90}
            max={90}
            unit="°"
            onChange={(tilt) => set("gradient", { tilt })}
          />
          <OpacitySlider
            value={gradient.opacity}
            onChange={(opacity) => set("gradient", { opacity })}
          />
        </Column>
      )}
      <Line />

      <LayerToggle
        label={l.layers.dots}
        on={dots.display}
        onChange={(display) => set("dots", { display })}
      />
      {dots.display && (
        <Column gap="8" paddingLeft="8">
          <ColorSelect
            label={f.color}
            value={dots.color}
            onChange={(color) => set("dots", { color })}
          />
          <SpacingSlider
            label={f.size}
            value={dots.size}
            onChange={(size) => set("dots", { size })}
          />
          <OpacitySlider
            value={dots.opacity}
            onChange={(opacity) => set("dots", { opacity })}
          />
        </Column>
      )}
      <Line />

      <LayerToggle
        label={l.layers.grid}
        on={grid.display}
        onChange={(display) => set("grid", { display })}
      />
      {grid.display && (
        <Column gap="8" paddingLeft="8">
          <ColorSelect
            label={f.color}
            value={grid.color}
            onChange={(color) => set("grid", { color })}
          />
          <Range
            label={f.cell}
            value={num(grid.width)}
            min={8}
            max={128}
            step={4}
            unit="px"
            onChange={(n) => set("grid", { width: `${n}px`, height: `${n}px` })}
          />
          <OpacitySlider
            value={grid.opacity}
            onChange={(opacity) => set("grid", { opacity })}
          />
        </Column>
      )}
      <Line />

      <LayerToggle
        label={l.layers.lines}
        on={lines.display}
        onChange={(display) => set("lines", { display })}
      />
      {lines.display && (
        <Column gap="8" paddingLeft="8">
          <ColorSelect
            label={f.color}
            value={lines.color}
            onChange={(color) => set("lines", { color })}
          />
          <SpacingSlider
            label={f.size}
            value={lines.size}
            onChange={(size) => set("lines", { size })}
          />
          <Range
            label={f.thickness}
            value={lines.thickness}
            min={1}
            max={8}
            unit="px"
            onChange={(thickness) => set("lines", { thickness })}
          />
          <Range
            label={f.angle}
            value={lines.angle}
            min={-90}
            max={90}
            step={5}
            unit="°"
            onChange={(angle) => set("lines", { angle })}
          />
          <OpacitySlider
            value={lines.opacity}
            onChange={(opacity) => set("lines", { opacity })}
          />
        </Column>
      )}
      <Line />

      <LayerToggle
        label={l.layers.mask}
        on={mask.display}
        onChange={(display) => set("mask", { display })}
      />
      {mask.display && (
        <Column gap="8" paddingLeft="8">
          <Pct
            label={f.x}
            value={mask.x}
            onChange={(x) => set("mask", { x })}
          />
          <Pct
            label={f.y}
            value={mask.y}
            onChange={(y) => set("mask", { y })}
          />
          <Range
            label={f.radius}
            value={num(mask.radius)}
            min={10}
            max={200}
            step={5}
            unit="svh"
            onChange={(n) => set("mask", { radius: `${n}svh` })}
          />
          <Switch
            checked={mask.cursor}
            onCheckedChange={(cursor) => set("mask", { cursor })}
            label={f.cursor}
          />
        </Column>
      )}
    </Column>
  );
}

function LayerToggle({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return <Switch checked={on} onCheckedChange={onChange} label={label} />;
}

function Range({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  return (
    <Slider
      size="s"
      label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onValueChange={onChange}
      showValue
      formatValue={(n) => `${n}${unit}`}
    />
  );
}

function Pct({
  label,
  value,
  onChange,
  max = 100,
}: {
  label: string;
  value: `${number}%`;
  onChange: (v: `${number}%`) => void;
  max?: number;
}) {
  return (
    <Range
      label={label}
      value={num(value)}
      max={max}
      unit="%"
      onChange={(n) => onChange(`${n}%`)}
    />
  );
}

function OpacitySlider({
  value,
  onChange,
}: {
  value: Opacity;
  onChange: (o: Opacity) => void;
}) {
  const { t } = useI18n();
  return (
    <Range
      label={t.themeLab.fx.opacity}
      value={value}
      step={10}
      unit="%"
      onChange={(n) => onChange(n as Opacity)}
    />
  );
}

function SpacingSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: StaticSpacingToken;
  onChange: (s: StaticSpacingToken) => void;
}) {
  const i = Math.max(0, SPACING.indexOf(value));
  return (
    <Slider
      size="s"
      label={label}
      min={0}
      max={SPACING.length - 1}
      step={1}
      value={i}
      onValueChange={(n) => onChange(SPACING[n])}
      showValue
      formatValue={(n) => `${parseInt(SPACING[n], 10) / 16}rem`}
    />
  );
}

function ColorSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const hex = normalizeHex(value);
  // A pasted hex shows as its own option, so the select still names what's on.
  const options = hex ? [hex, ...COLORS] : COLORS;
  return (
    <Column gap="4" flex={1} minWidth="0">
      <Select
        id={id}
        label={label}
        size="s"
        value={value}
        onValueChange={(v) => onChange(String(v))}
        options={options.map((c) => ({
          value: c,
          label: c,
          prefix: <Swatch color={c} />,
        }))}
      />
      <HexField
        label={t.themeLab.orHex}
        value={hex ?? ""}
        onChange={onChange}
      />
    </Column>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      style={{
        width: 14,
        height: 14,
        borderRadius: 4,
        flexShrink: 0,
        background: normalizeHex(color) ?? `var(--${color})`,
        boxShadow: "inset 0 0 0 1px var(--neutral-alpha-medium)",
      }}
    />
  );
}
