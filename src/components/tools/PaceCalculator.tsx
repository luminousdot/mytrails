"use client";

import { Column, Feedback, Heading, NumberInput, Row, SegmentedControl, Text } from "@once-ui-system/core";
import { useI18n } from "../../i18n/I18nProvider";
import { useToolState } from "../../lib/tool-state";
import {
  defaultAidMinutes,
  finishFromPace,
  mss,
  paceForGoal,
  parseClock,
  type Terrain,
} from "../../lib/trail-tools";
import type { Race } from "../../lib/types";
import { CUSTOM, ClockField, EstimateTiles, RacePicker } from "./ToolBits";
import { ToolWizard, WIZARD_START } from "./ToolWizard";

const TERRAINS: Terrain[] = ["smooth", "mixed", "technical"];

const START = {
  ...WIZARD_START,
  slug: CUSTOM,
  dist: 0,
  km: 25,
  gain: 1000,
  pace: "6:30",
  goal: "4:00",
  terrain: "mixed" as Terrain,
  aid: null as number | null,
  mode: "time" as "time" | "goal",
};

/** Finish time from a flat pace on a course, or the flat pace a goal time asks for. */
export function PaceCalculator({ races }: { races: Race[] }) {
  const { t } = useI18n();
  const p = t.tools.pace;
  const st = t.tools.steps;
  const [s, set, reset] = useToolState("pace", START);

  const race = races.find((r) => r.slug === s.slug);
  const d = race?.distances[s.dist];
  const km = race ? d?.distance_km ?? 0 : s.km;
  const gain = race ? d?.elevation_gain_m ?? 0 : s.gain;
  const aidMin = s.aid ?? defaultAidMinutes(km);

  const pace = parseClock(s.pace);
  const goalH = parseClock(s.goal);
  const estimate = pace && km > 0 ? finishFromPace({ km, gainM: gain, flatPace: pace, terrain: s.terrain, aidMin }) : null;
  const needed = goalH && km > 0 ? paceForGoal(goalH * 60, { km, gainM: gain, terrain: s.terrain, aidMin }) : null;

  const results = (
    <Column gap="32" fillWidth>
      {s.mode === "time" && estimate && <EstimateTiles estimate={estimate} km={km} />}
      {s.mode === "goal" && needed != null && (needed > 0 ? (
        <Column padding="20" radius="l" gap="4" background="brand-alpha-weak">
          <Text textVariant="label-default-s" onBackground="brand-strong">{p.needed}</Text>
          <Text textVariant="display-strong-s" onBackground="neutral-strong">{t.tools.perKm.replace("{pace}", mss(needed))}</Text>
          <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{p.neededHint}</Text>
        </Column>
      ) : (
        <Feedback tone="warning" description={p.tooFast} />
      ))}
      <Column gap="12" maxWidth="40rem">
        <Heading as="h2" textVariant="heading-strong-l">{p.howTitle}</Heading>
        {[p.how1, p.how2, p.how3, p.how4].map((line) => (
          <Text key={line} textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{line}</Text>
        ))}
      </Column>
    </Column>
  );

  return (
    <ToolWizard
      id="pace"
      position={s}
      setPosition={set}
      onRestart={reset}
      input={{ tool: "pace", slug: race ? s.slug : "", dist: s.dist, km: s.km, gain: s.gain, terrain: s.terrain, mode: s.mode, pace: s.pace, goal: s.goal, aid: s.aid }}
      results={results}
      steps={[
        {
          title: st.course,
          hint: st.courseHint,
          ready: km > 0,
          content: (
            <>
              <RacePicker id="pace" races={races} slug={s.slug} dist={s.dist} onChange={(slug, dist) => set({ slug, dist, aid: null })} />
              {!race && (
                <Row gap="12" s={{ direction: "column" }}>
                  <NumberInput id="pace-km" className="interactive-field" focusRing label={t.tools.km} value={s.km} min={1} max={400} step={1}
                    onValueChange={(v) => Number.isFinite(v) && set({ km: v })} />
                  <NumberInput id="pace-gain" className="interactive-field" focusRing label={t.tools.gain} value={s.gain} min={0} max={30000} step={100}
                    onValueChange={(v) => Number.isFinite(v) && set({ gain: v })} />
                </Row>
              )}
            </>
          ),
        },
        {
          title: st.terrain,
          hint: t.tools.terrainHint,
          content: (
            <SegmentedControl
              semantics="radio"
              sliding={false}
              aria-label={t.tools.terrain}
              value={s.terrain}
              onValueChange={(v) => set({ terrain: v as Terrain })}
              buttons={TERRAINS.map((x) => ({ value: x, label: t.tools.terrains[x], tone: "brand" as const }))}
            />
          ),
        },
        {
          title: st.pace,
          ready: s.mode === "time" ? Boolean(pace) : Boolean(goalH),
          content: (
            <>
              <SegmentedControl
                semantics="radio"
                sliding={false}
                aria-label={p.mode}
                value={s.mode}
                onValueChange={(v) => set({ mode: v as "time" | "goal" })}
                buttons={[
                  { value: "time", label: p.modeTime, tone: "brand" as const },
                  { value: "goal", label: p.modeGoal, tone: "brand" as const },
                ]}
              />
              <Row gap="12" s={{ direction: "column" }}>
                {s.mode === "time" ? (
                  <ClockField id="pace-flat" label={t.tools.flatPace} value={s.pace} onChange={(v) => set({ pace: v })}
                    error={pace ? undefined : t.tools.badPace} description={t.tools.flatPaceHint} />
                ) : (
                  <ClockField id="pace-goal" label={p.goal} value={s.goal} onChange={(v) => set({ goal: v })}
                    error={goalH ? undefined : p.badGoal} />
                )}
                <NumberInput id="pace-aid" className="interactive-field" focusRing label={t.tools.aid} value={aidMin} min={0} max={600} step={5}
                  onValueChange={(v) => Number.isFinite(v) && set({ aid: v })} />
              </Row>
            </>
          ),
        },
      ]}
    />
  );
}
