"use client";

import { Button, Column, Feedback, NumberInput, Row, SegmentedControl, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import {
  INDEX_MAX,
  INDEX_MIN,
  finishFromIndex,
  finishFromPace,
  parseClock,
  type Terrain,
} from "../../lib/trail-tools";
import type { Race } from "../../lib/types";
import { ClockField, EstimateTiles, RacePicker, typicalRace } from "./ToolBits";

const TERRAINS: Terrain[] = ["smooth", "mixed", "technical"];

/** A race from the calendar plus an ITRA index or a flat pace → finish time range. */
export function RacePredictor({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const p = t.tools.predictor;
  const [slug, setSlug] = useState(() => typicalRace(races)?.slug ?? "");
  const [dist, setDist] = useState(0);
  const [by, setBy] = useState<"index" | "pace">("index");
  const [index, setIndex] = useState(500);
  const [paceText, setPaceText] = useState("6:30");
  const [terrain, setTerrain] = useState<Terrain>("mixed");

  const race = races.find((r) => r.slug === slug);
  const d = race?.distances[dist];
  const km = d?.distance_km ?? 0;
  const gain = d?.elevation_gain_m;
  const pace = parseClock(paceText);
  const estimate =
    km > 0
      ? by === "index"
        ? finishFromIndex(km, gain ?? 0, index)
        : pace
          ? finishFromPace({ km, gainM: gain ?? 0, flatPace: pace, terrain })
          : null
      : null;
  const limit = d?.time_limit_hours;
  const nearLimit = estimate && limit ? estimate.tough >= limit * 60 * 0.95 : false;

  return (
    <Column gap="32" fillWidth>
      <Column background="surface" radius="l" padding="24" gap="20" s={{ padding: "16" }}>
        <RacePicker id="pred" races={races} slug={slug} dist={dist} allowCustom={false}
          onChange={(s, i) => { setSlug(s); setDist(i); }} />
        <Column gap="8">
          <Text textVariant="label-default-s" onBackground="neutral-medium">{p.by}</Text>
          <SegmentedControl
            semantics="radio"
            sliding={false}
            aria-label={p.by}
            value={by}
            onValueChange={(v) => setBy(v as "index" | "pace")}
            buttons={[
              { value: "index", label: p.byIndex, tone: "brand" as const },
              { value: "pace", label: p.byPace, tone: "brand" as const },
            ]}
          />
        </Column>
        {by === "index" ? (
          <NumberInput id="pred-index" className="interactive-field" focusRing label={p.index} description={p.indexHint}
            value={index} min={INDEX_MIN} max={INDEX_MAX} step={10}
            onValueChange={(v) => Number.isFinite(v) && setIndex(v)} />
        ) : (
          <Column gap="16">
            <ClockField id="pred-pace" label={t.tools.flatPace} value={paceText} onChange={setPaceText}
              error={pace ? undefined : t.tools.badPace} description={t.tools.flatPaceHint} />
            <Column gap="8">
              <Text textVariant="label-default-s" onBackground="neutral-medium">{t.tools.terrain}</Text>
              <SegmentedControl
                semantics="radio"
                sliding={false}
                aria-label={t.tools.terrain}
                value={terrain}
                onValueChange={(v) => setTerrain(v as Terrain)}
                buttons={TERRAINS.map((x) => ({ value: x, label: t.tools.terrains[x], tone: "brand" as const }))}
              />
            </Column>
          </Column>
        )}
      </Column>

      <Column gap="16" aria-live="polite">
        {gain == null && <Feedback tone="info" description={p.noData} />}
        {estimate && <EstimateTiles estimate={estimate} km={km} />}
        {limit && (
          <Text textVariant="body-default-s" onBackground="neutral-medium">{fill(p.cutoff, { h: limit })}</Text>
        )}
        {nearLimit && <Feedback tone="warning" description={p.overCutoff} />}
        {race && (
          <Row>
            <Button variant="secondary" suffixIcon="arrowRight" href={localePath(lang, `/races/${race.slug}`)}>{p.viewRace}</Button>
          </Row>
        )}
      </Column>
    </Column>
  );
}
