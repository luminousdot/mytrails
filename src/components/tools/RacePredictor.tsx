"use client";

import { Button, Column, Feedback, NumberInput, Row, SegmentedControl, Text } from "@once-ui-system/core";
import { fill, localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { useToolState } from "../../lib/tool-state";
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
import { ToolWizard, WIZARD_START } from "./ToolWizard";

const TERRAINS: Terrain[] = ["smooth", "mixed", "technical"];

/** "" means "not picked yet": the tool starts on a typical trail race. */
const START = {
  ...WIZARD_START,
  slug: "",
  dist: 0,
  by: "index" as "index" | "pace",
  index: 500,
  pace: "6:30",
  terrain: "mixed" as Terrain,
};

/** A race from the calendar plus an ITRA index or a flat pace → finish time range. */
export function RacePredictor({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const p = t.tools.predictor;
  const st = t.tools.steps;
  const [s, set, reset] = useToolState("predictor", START);

  const slug = s.slug || typicalRace(races)?.slug || "";
  const race = races.find((r) => r.slug === slug);
  const d = race?.distances[s.dist];
  const km = d?.distance_km ?? 0;
  const gain = d?.elevation_gain_m;
  const pace = parseClock(s.pace);
  const estimate =
    km > 0
      ? s.by === "index"
        ? finishFromIndex(km, gain ?? 0, s.index)
        : pace
          ? finishFromPace({ km, gainM: gain ?? 0, flatPace: pace, terrain: s.terrain })
          : null
      : null;
  const limit = d?.time_limit_hours;
  const nearLimit = estimate && limit ? estimate.tough >= limit * 60 * 0.95 : false;

  const results = (
    <Column gap="16" fillWidth>
      {gain == null && <Feedback tone="info" description={p.noData} />}
      {estimate && <EstimateTiles estimate={estimate} km={km} />}
      {limit && <Text textVariant="body-default-s" onBackground="neutral-medium">{fill(p.cutoff, { h: limit })}</Text>}
      {nearLimit && <Feedback tone="warning" description={p.overCutoff} />}
      {race && (
        <Row>
          <Button variant="secondary" suffixIcon="arrowRight" href={localePath(lang, `/races/${race.slug}`)}>{p.viewRace}</Button>
        </Row>
      )}
    </Column>
  );

  return (
    <ToolWizard
      id="pred"
      position={s}
      setPosition={set}
      onRestart={reset}
      input={{ tool: "predictor", slug, dist: s.dist, by: s.by, index: s.index, pace: s.pace, terrain: s.terrain }}
      results={results}
      steps={[
        {
          title: st.race,
          hint: st.raceHint,
          ready: km > 0,
          content: <RacePicker id="pred" races={races} slug={slug} dist={s.dist} allowCustom={false} onChange={(x, dist) => set({ slug: x, dist })} />,
        },
        {
          title: st.fitness,
          hint: st.fitnessHint,
          ready: s.by === "index" || Boolean(pace),
          content: (
            <>
              <SegmentedControl
                semantics="radio"
                sliding={false}
                aria-label={p.by}
                value={s.by}
                onValueChange={(v) => set({ by: v as "index" | "pace" })}
                buttons={[
                  { value: "index", label: p.byIndex, tone: "brand" as const },
                  { value: "pace", label: p.byPace, tone: "brand" as const },
                ]}
              />
              {s.by === "index" ? (
                <NumberInput id="pred-index" className="interactive-field" focusRing label={p.index} description={p.indexHint}
                  value={s.index} min={INDEX_MIN} max={INDEX_MAX} step={10}
                  onValueChange={(v) => Number.isFinite(v) && set({ index: v })} />
              ) : (
                <Column gap="16">
                  <ClockField id="pred-pace" label={t.tools.flatPace} value={s.pace} onChange={(v) => set({ pace: v })}
                    error={pace ? undefined : t.tools.badPace} description={t.tools.flatPaceHint} />
                  <Column gap="8">
                    <Text textVariant="label-default-s" onBackground="neutral-medium">{t.tools.terrain}</Text>
                    <SegmentedControl
                      semantics="radio"
                      sliding={false}
                      aria-label={t.tools.terrain}
                      value={s.terrain}
                      onValueChange={(v) => set({ terrain: v as Terrain })}
                      buttons={TERRAINS.map((x) => ({ value: x, label: t.tools.terrains[x], tone: "brand" as const }))}
                    />
                  </Column>
                </Column>
              )}
            </>
          ),
        },
      ]}
    />
  );
}
