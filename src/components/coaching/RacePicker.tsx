"use client";

import { Column, DateInput, Input, NumberInput, Select } from "@once-ui-system/core";
import { useMemo, useState } from "react";
import { fill, intlLocale } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { todayIn, type RaceInput } from "../../lib/coaching/days";
import { useRaceIndex } from "../../lib/race-index";

type Mode = "none" | "hand" | string; // otherwise a listed race's id

const asDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const asDate = (day: string) => (day ? new Date(`${day}T12:00:00`) : undefined);
const blank: RaceInput = { raceId: null, name: "", day: "", km: 0, climb: null, note: "" };

/**
 * A race: picked from mytrail.run (with a distance when it has several), typed by
 * hand, or "not sure yet" (null). Check the result with cleanRace before sending.
 */
export function RacePicker({ value, onChange, error, none }: {
  value: RaceInput | null; onChange: (r: RaceInput | null) => void; error?: string;
  /** What the empty choice says, when "not sure yet" isn't an answer. */ none?: string;
}) {
  const { lang, t } = useI18n();
  const r = t.coaching.racePicker;
  const { races } = useRaceIndex();
  const today = useMemo(() => todayIn(new Date()), []);
  const upcoming = useMemo(() => races.filter((x) => x.date_start >= today), [races, today]);
  const [mode, setMode] = useState<Mode>(value === null ? "none" : value.raceId ?? "hand");
  const listed = upcoming.find((x) => x.id === mode);
  const date = (day: string) => new Intl.DateTimeFormat(lang === "sr" ? "sr-Latn" : "en-GB", { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(`${day}T12:00:00`));
  const distance = (km: number, climb: number | null | undefined) =>
    climb ? fill(r.kmClimb, { km: km.toLocaleString(lang), climb: climb.toLocaleString(lang) }) : fill(r.kmOnly, { km: km.toLocaleString(lang) });

  const pick = (m: string) => {
    setMode(m);
    if (m === "none") return onChange(null);
    if (m === "hand") return onChange({ ...blank, note: value?.note ?? "" });
    const race = upcoming.find((x) => x.id === m);
    const d = race?.distances[0];
    if (race) onChange({ raceId: race.id, name: race.name, day: race.date_start, km: d?.distance_km ?? 0, climb: d?.elevation_gain_m ?? null, note: value?.note ?? "" });
  };
  const set = (change: Partial<RaceInput>) => onChange({ ...(value ?? blank), ...change });

  return (
    <Column fillWidth gap="16">
      <Select id="race-pick" label={r.label} searchable value={mode} onValueChange={(v) => pick(v as string)}
        error={!!error && mode !== "hand"} errorMessage={mode !== "hand" ? error : undefined}
        options={[
          { value: "none", label: none ?? r.none },
          ...upcoming.map((x) => ({ value: x.id, label: x.name, description: `${date(x.date_start)}, ${x.city}` })),
          { value: "hand", label: r.hand },
        ]} />
      {listed && listed.distances.length > 1 && value && (
        <Select id="race-distance" label={r.distance}
          value={String(Math.max(0, listed.distances.findIndex((d) => d.distance_km === value.km)))}
          onValueChange={(i) => { const d = listed.distances[Number(i)]; if (d) set({ km: d.distance_km ?? 0, climb: d.elevation_gain_m ?? null }); }}
          options={listed.distances.map((d, i) => ({ value: String(i), label: distance(d.distance_km ?? 0, d.elevation_gain_m) }))} />
      )}
      {mode === "hand" && value && (
        <Column fillWidth gap="16">
          <Input id="race-name" label={r.name} value={value.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
          <DateInput id="race-day" label={r.day} locale={intlLocale[lang]} value={asDate(value.day)} minDate={asDate(today)} onValueChange={(d: Date) => set({ day: asDay(d) })} />
          <NumberInput id="race-km" label={r.km} min={0} max={400} step={0.1} value={value.km || undefined}
            onValueChange={(km: number) => set({ km })} />
          <NumberInput id="race-climb" label={r.climb} min={0} max={30000} step={10} value={value.climb ?? undefined}
            onValueChange={(climb: number) => set({ climb: Number.isFinite(climb) ? Math.round(climb) : null })} />
        </Column>
      )}
      {mode !== "none" && value && (
        <Input id="race-note" label={r.note} placeholder={r.notePlaceholder} value={value.note} maxLength={500}
          onChange={(e) => set({ note: e.target.value })} error={!!error && mode === "hand"} errorMessage={mode === "hand" ? error : undefined} />
      )}
    </Column>
  );
}
