"use client";

import { Column, Feedback, Heading, NumberInput, Row, SegmentedControl, Text } from "@once-ui-system/core";
import { useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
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

const TERRAINS: Terrain[] = ["smooth", "mixed", "technical"];

/** Finish time from a flat pace on a course, or the flat pace a goal time asks for. */
export function PaceCalculator({ races }: { races: Race[] }) {
  const { t } = useI18n();
  const p = t.tools.pace;
  const [slug, setSlug] = useState(CUSTOM);
  const [dist, setDist] = useState(0);
  const [ownKm, setOwnKm] = useState(25);
  const [ownGain, setOwnGain] = useState(1000);
  const [paceText, setPaceText] = useState("6:30");
  const [goalText, setGoalText] = useState("4:00");
  const [terrain, setTerrain] = useState<Terrain>("mixed");
  const [aid, setAid] = useState<number | null>(null);
  const [mode, setMode] = useState<"time" | "goal">("time");

  const race = races.find((r) => r.slug === slug);
  const d = race?.distances[dist];
  const km = race ? d?.distance_km ?? 0 : ownKm;
  const gain = race ? d?.elevation_gain_m ?? 0 : ownGain;
  const aidMin = aid ?? defaultAidMinutes(km);

  const pace = parseClock(paceText);
  const goalH = parseClock(goalText);
  const estimate = pace && km > 0 ? finishFromPace({ km, gainM: gain, flatPace: pace, terrain, aidMin }) : null;
  const needed = goalH && km > 0 ? paceForGoal(goalH * 60, { km, gainM: gain, terrain, aidMin }) : null;

  return (
    <Column gap="32" fillWidth>
      <Column background="surface" radius="l" padding="24" gap="20" s={{ padding: "16" }}>
        <RacePicker id="pace" races={races} slug={slug} dist={dist} onChange={(s, i) => { setSlug(s); setDist(i); setAid(null); }} />
        {!race && (
          <Row gap="12" s={{ direction: "column" }}>
            <NumberInput id="pace-km" className="interactive-field" focusRing label={t.tools.km} value={ownKm} min={1} max={400} step={1}
              onValueChange={(v) => Number.isFinite(v) && setOwnKm(v)} />
            <NumberInput id="pace-gain" className="interactive-field" focusRing label={t.tools.gain} value={ownGain} min={0} max={30000} step={100}
              onValueChange={(v) => Number.isFinite(v) && setOwnGain(v)} />
          </Row>
        )}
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
          <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">{t.tools.terrainHint}</Text>
        </Column>
        <Column gap="8">
          <Text textVariant="label-default-s" onBackground="neutral-medium">{p.mode}</Text>
          <SegmentedControl
            semantics="radio"
            sliding={false}
            aria-label={p.mode}
            value={mode}
            onValueChange={(v) => setMode(v as "time" | "goal")}
            buttons={[
              { value: "time", label: p.modeTime, tone: "brand" as const },
              { value: "goal", label: p.modeGoal, tone: "brand" as const },
            ]}
          />
        </Column>
        <Row gap="12" s={{ direction: "column" }}>
          {mode === "time" ? (
            <ClockField id="pace-flat" label={t.tools.flatPace} value={paceText} onChange={setPaceText}
              error={pace ? undefined : t.tools.badPace} description={t.tools.flatPaceHint} />
          ) : (
            <ClockField id="pace-goal" label={p.goal} value={goalText} onChange={setGoalText}
              error={goalH ? undefined : p.badGoal} />
          )}
          <NumberInput id="pace-aid" className="interactive-field" focusRing label={t.tools.aid} value={aidMin} min={0} max={600} step={5}
            onValueChange={(v) => Number.isFinite(v) && setAid(v)} />
        </Row>
      </Column>

      <Column gap="16" aria-live="polite">
        {mode === "time" && estimate && <EstimateTiles estimate={estimate} km={km} />}
        {mode === "goal" && needed != null && (needed > 0 ? (
          <Column padding="20" radius="l" gap="4" background="brand-alpha-weak">
            <Text textVariant="label-default-s" onBackground="brand-strong">{p.needed}</Text>
            <Text textVariant="display-strong-s" onBackground="neutral-strong">{t.tools.perKm.replace("{pace}", mss(needed))}</Text>
            <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{p.neededHint}</Text>
          </Column>
        ) : (
          <Feedback tone="warning" description={p.tooFast} />
        ))}
      </Column>

      <Column gap="12" maxWidth="40rem">
        <Heading as="h2" textVariant="heading-strong-l">{p.howTitle}</Heading>
        {[p.how1, p.how2, p.how3, p.how4].map((line) => (
          <Text key={line} textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{line}</Text>
        ))}
      </Column>
    </Column>
  );
}
