"use client";

import { Column, NumberInput, Row, SegmentedControl, Text } from "@once-ui-system/core";
import { useMemo } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { WT_MAX, WT_MIN, clamp, type Level } from "../../lib/fuel";
import { setMe, useFuelState } from "../../lib/fuel-store";
import { useToolState } from "../../lib/tool-state";
import type { Race } from "../../lib/types";
import { FuelPlan } from "../FuelPlan";
import { CUSTOM, RacePicker, typicalRace } from "./ToolBits";
import { ToolWizard, WIZARD_START } from "./ToolWizard";

const LEVELS: Level[] = ["fast", "steady", "relaxed"];
const GUTS = [["cautious", 60], ["moderate", 75], ["trained", 90]] as const;

/** "" means "not picked yet": the tool starts on a typical trail race. */
const START = { ...WIZARD_START, slug: "", dist: 0, km: 42, gain: 2000 };

/**
 * The race page's fuel plan on its own: for a race from the calendar or a
 * course the runner types in. A typed course gets May's conditions, which the
 * plan lets the runner change. "About you" is the same store the race pages use.
 */
export function FuelPlanner({ races }: { races: Race[] }) {
  const { t } = useI18n();
  const f = t.fuel;
  const st = t.tools.steps;
  const [s, set, reset] = useToolState("nutrition", START);
  const { me } = useFuelState();

  const slug = s.slug || typicalRace(races)?.slug || CUSTOM;
  const own = useMemo<Race>(
    () => ({
      id: CUSTOM,
      slug: CUSTOM,
      name: t.tools.customCourse,
      country: "",
      date_start: "2027-05-15",
      lat: 0,
      lng: 0,
      source: CUSTOM,
      distances: [{ distance_km: s.km, elevation_gain_m: s.gain }],
    }),
    [s.km, s.gain, t],
  );
  const race = races.find((r) => r.slug === slug) ?? own;
  const custom = race === own;

  return (
    <ToolWizard
      id="fuel"
      position={s}
      setPosition={set}
      onRestart={reset}
      input={{ tool: "nutrition", slug: custom ? "" : slug, dist: s.dist, km: s.km, gain: s.gain, wtKg: me.wtKg, tol: me.tol, level: me.level }}
      results={<FuelPlan key={race.slug} race={race} distanceIndex={custom ? 0 : s.dist} />}
      steps={[
        {
          title: st.course,
          hint: st.courseHint,
          content: (
            <>
              <RacePicker id="fuel" races={races} slug={slug} dist={s.dist} onChange={(x, dist) => set({ slug: x, dist })} />
              {custom && (
                <Row gap="12" s={{ direction: "column" }}>
                  <NumberInput id="fuel-km" className="interactive-field" focusRing label={t.tools.km} value={s.km} min={1} max={400}
                    onValueChange={(v) => Number.isFinite(v) && v > 0 && set({ km: v })} />
                  <NumberInput id="fuel-gain" className="interactive-field" focusRing label={t.tools.gain} value={s.gain} min={0} max={30000} step={100}
                    onValueChange={(v) => Number.isFinite(v) && set({ gain: v })} />
                </Row>
              )}
            </>
          ),
        },
        {
          title: st.you,
          hint: st.youHint,
          content: (
            <>
              <Column maxWidth="20rem">
                <NumberInput id="fuel-weight" className="interactive-field" focusRing label={f.weight} value={me.wtKg} min={WT_MIN} max={WT_MAX}
                  onValueChange={(v) => Number.isFinite(v) && setMe({ wtKg: clamp(v, WT_MIN, WT_MAX) })} />
              </Column>
              <Column gap="8">
                <Text textVariant="label-default-s" onBackground="neutral-medium">{f.pace}</Text>
                <SegmentedControl semantics="radio" sliding={false} aria-label={f.pace} value={me.level}
                  onValueChange={(v) => setMe({ level: v as Level })}
                  buttons={LEVELS.map((l) => ({ value: l, label: f.paces[l], tone: "brand" as const }))} />
              </Column>
              <Column gap="8">
                <Text textVariant="label-default-s" onBackground="neutral-medium">{f.gut}</Text>
                <SegmentedControl semantics="radio" sliding={false} aria-label={f.gut} value={String(me.tol)}
                  onValueChange={(v) => setMe({ tol: Number(v) })}
                  buttons={GUTS.map(([k, g]) => ({ value: String(g), label: `${f.guts[k]} · ${g} g/h`, tone: "brand" as const }))} />
              </Column>
            </>
          ),
        },
      ]}
    />
  );
}
