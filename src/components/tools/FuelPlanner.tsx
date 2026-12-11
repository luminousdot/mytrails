"use client";

import { Column, NumberInput, Row } from "@once-ui-system/core";
import { useMemo, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import type { Race } from "../../lib/types";
import { FuelPlan } from "../FuelPlan";
import { CUSTOM, RacePicker, typicalRace } from "./ToolBits";

/**
 * The race page's fuel plan on its own: for a race from the calendar or a
 * course the runner types in. A typed course gets May's conditions, which the
 * plan lets the runner change.
 */
export function FuelPlanner({ races }: { races: Race[] }) {
  const { t } = useI18n();
  const [slug, setSlug] = useState(() => typicalRace(races)?.slug ?? CUSTOM);
  const [dist, setDist] = useState(0);
  const [km, setKm] = useState(42);
  const [gain, setGain] = useState(2000);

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
      distances: [{ distance_km: km, elevation_gain_m: gain }],
    }),
    [km, gain, t],
  );
  const race = races.find((r) => r.slug === slug) ?? own;

  return (
    <Column gap="24" fillWidth>
      <Column background="surface" radius="l" padding="24" gap="20" s={{ padding: "16" }}>
        <RacePicker id="fuel" races={races} slug={slug} dist={dist} onChange={(s, i) => { setSlug(s); setDist(i); }} />
        {race === own && (
          <Row gap="12" s={{ direction: "column" }}>
            <NumberInput id="fuel-km" className="interactive-field" focusRing label={t.tools.km} value={km} min={1} max={400}
              onValueChange={(v) => Number.isFinite(v) && v > 0 && setKm(v)} />
            <NumberInput id="fuel-gain" className="interactive-field" focusRing label={t.tools.gain} value={gain} min={0} max={30000} step={100}
              onValueChange={(v) => Number.isFinite(v) && setGain(v)} />
          </Row>
        )}
      </Column>
      <FuelPlan key={race.slug} race={race} distanceIndex={race === own ? 0 : dist} />
    </Column>
  );
}
