"use client";

import { Column, Grid, Heading, Row, SegmentedControl, Tag, Text } from "@once-ui-system/core";
import { useMemo } from "react";
import { fill } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatNumber } from "../../lib/race-utils";
import { useToolState } from "../../lib/tool-state";
import {
  shortlist,
  type Answers,
  type Distance,
  type DropPref,
  type Feel,
  type Priority,
  type Terrain,
} from "../../lib/shoes";
import { ToolWizard, WIZARD_START } from "./ToolWizard";

const TERRAINS: Terrain[] = ["smooth", "mixed", "technical", "mud"];
const DISTANCES: Distance[] = ["short", "long", "ultra"];
const FEELS: Feel[] = ["cushioned", "balanced", "ground"];
const DROPS: DropPref[] = ["any", "low", "mid", "high"];
const PRIORITIES: Priority[] = ["light", "stable", "roomy", "value"];

const START = { ...WIZARD_START, terrain: "mixed" as Terrain, distance: "long" as Distance, feel: "balanced" as Feel, drop: "any" as DropPref, priority: "light" as Priority };

/** Five questions, three shoes from three brands, their numbers side by side. */
export function ShoeFinder() {
  const { lang, t } = useI18n();
  const s = t.tools.shoes;
  const [st, set, reset] = useToolState("shoes", START);
  const a: Answers = { terrain: st.terrain, distance: st.distance, feel: st.feel, drop: st.drop, priority: st.priority };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => shortlist(a), [a.terrain, a.distance, a.feel, a.drop, a.priority]);
  const n = (v: number, d = 0) => formatNumber(v, lang, d);

  const question = <K extends keyof Answers>(key: K, label: string, values: Answers[K][], labels: Record<string, string>) => (
    <SegmentedControl
      semantics="radio"
      sliding={false}
      aria-label={label}
      value={a[key]}
      onValueChange={(v) => set({ [key]: v } as Partial<typeof START>)}
      buttons={values.map((v) => ({ value: v, label: labels[v], tone: "brand" as const }))}
    />
  );

  const sources = [...new Set(list.map((x) => x.shoe.source))].join(", ");

  const results = (
    <Column gap="40" fillWidth>
      <Column gap="16">
        <Heading as="h2" textVariant="heading-strong-l">{s.results}</Heading>
        <Grid columns="3" gap="8" s={{ columns: "1" }}>
          {list.map(({ shoe, reasons }, i) => (
            <Column key={shoe.id} padding="20" radius="l" gap="16" background={i === 0 ? "brand-alpha-weak" : "surface"}>
              <Column gap="4">
                <Row gap="8" vertical="center" horizontal="between">
                  <Text textVariant="label-default-s" onBackground={i === 0 ? "brand-strong" : "neutral-medium"}>{shoe.brand}</Text>
                  {i === 0 && <Tag size="s" tone="brand">{s.best}</Tag>}
                </Row>
                <Text textVariant="heading-strong-l" onBackground="neutral-strong">{shoe.model}</Text>
              </Column>
              <Column gap="4">
                {reasons.map((r) => (
                  <Text key={r} textVariant="body-default-s" onBackground="neutral-medium">· {s.why[r]}</Text>
                ))}
              </Column>
              <Column as="dl" gap="8">
                {[
                  [s.weight, `${n(shoe.weightG)} g`],
                  [s.stack, `${n(shoe.heelMm, 1)} / ${n(shoe.foreMm, 1)} mm`],
                  [s.dropLabel, `${n(shoe.dropMm, 1)} mm`],
                  [s.lugs, shoe.lugMm != null ? `${n(shoe.lugMm, 1)} mm` : s.unknown],
                ].map(([k, v]) => (
                  <Row key={k} horizontal="between" gap="8">
                    <Text as="dt" textVariant="body-default-s" onBackground="neutral-weak">{k}</Text>
                    <Text as="dd" textVariant="label-strong-s" onBackground="neutral-strong">{v}</Text>
                  </Row>
                ))}
              </Column>
            </Column>
          ))}
        </Grid>
        <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">{fill(s.source, { source: sources })}</Text>
      </Column>

      <Column gap="12" maxWidth="40rem">
        <Heading as="h2" textVariant="heading-strong-l">{s.tipsTitle}</Heading>
        {s.tips.map((tip) => (
          <Text key={tip} textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{tip}</Text>
        ))}
      </Column>
    </Column>
  );

  return (
    <ToolWizard
      id="shoes"
      position={st}
      setPosition={set}
      onRestart={reset}
      input={{ tool: "shoes", answers: a }}
      results={results}
      steps={[
        { title: s.terrain, content: question("terrain", s.terrain, TERRAINS, s.terrains) },
        { title: s.distance, content: question("distance", s.distance, DISTANCES, s.distances) },
        { title: s.feel, content: question("feel", s.feel, FEELS, s.feels) },
        { title: s.drop, hint: s.dropHint, content: question("drop", s.drop, DROPS, s.drops) },
        { title: s.priority, content: question("priority", s.priority, PRIORITIES, s.priorities) },
      ]}
    />
  );
}
