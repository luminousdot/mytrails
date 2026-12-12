"use client";

import { Button, Column, Heading, Icon, Row, SegmentedControl, Select, SmartLink, Text } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { fill, localePath, plural } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { useSavedRaces } from "../../lib/saved-races";
import { adviceFor, seasonFor, sessionFor, type Item, type Planner, type SeasonRace, type Version } from "../../lib/strength";
import { phaseWeeks, seasonBlocks } from "../../lib/trail-tools";
import type { Race } from "../../lib/types";

const plan: Planner = (today, raceDate, km) => ({ blocks: seasonBlocks(today, raceDate, km), recoverWeeks: phaseWeeks(km).recover });

// Today, read on the client only: the page is prerendered, so the server has no "today" to share.
const noop = () => () => {};
function useToday(): string | null {
  return useSyncExternalStore(
    noop,
    () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    () => null,
  );
}

function toSeasonRace(r: Race): SeasonRace {
  return { id: r.id, date: r.date_start, km: Math.max(0, ...r.distances.map((d) => d.distance_km ?? 0)) };
}

/** Željko Radović's leg session, with how often to do it in this part of the runner's season. */
export function LegStrength({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const s = t.tools.strength;
  const pathname = usePathname();
  const today = useToday();
  const { ids } = useSavedRaces();

  const saved = useMemo(() => races.filter((r) => ids.includes(r.id)), [races, ids]);
  const [picked, setPicked] = useState<string | null>(null);
  const pickedRace = saved.find((r) => r.id === picked);
  const season = useMemo(() => {
    if (!today) return null;
    const pool = (pickedRace ? [pickedRace] : saved).map(toSeasonRace);
    return seasonFor(today, pool, plan);
  }, [today, saved, pickedRace]);
  const advice = season ? adviceFor(season) : null;
  const race = season?.race ? saved.find((r) => r.id === season.race?.id) : undefined;

  const [chosen, setChosen] = useState<Version | null>(null);
  const version: Version = chosen ?? advice?.version ?? "full";
  const items = sessionFor(version, advice?.sets ?? 3);

  const seasonText = !season?.race
    ? s.offSeason
    : advice?.rest
      ? s.phase.rest
      : s.phase[season.phase ?? "base"];
  const when = !season?.race
    ? null
    : season.daysSinceRace != null
      ? plural(lang, season.daysSinceRace, s.daysAfter)
      : plural(lang, Math.floor((season.daysToRace ?? 0) / 7), s.weeksTo);

  return (
    <Column gap="24" fillWidth>
      <Column background="brand-alpha-weak" radius="l" padding="20" gap="8" fillWidth aria-live="polite">
        {race && (
          <Row gap="8" vertical="center" wrap>
            <Icon name="flag" size="s" onBackground="brand-medium" />
            <Text textVariant="label-strong-m" onBackground="neutral-strong">{race.name}</Text>
            {when && <Text textVariant="body-default-s" onBackground="neutral-medium">· {when}</Text>}
          </Row>
        )}
        <Text textVariant="body-default-m" onBackground="neutral-strong" wrap="pretty">{seasonText}</Text>
        {today && saved.length === 0 && (
          <SmartLink href={localePath(lang, "/")}>{s.addRace}</SmartLink>
        )}
        {saved.length > 1 && (
          <Select
            id="strength-race"
            label={t.tools.pickRace}
            value={race?.id ?? ""}
            onValueChange={(v) => setPicked(typeof v === "string" ? v : null)}
            options={saved.map((r) => ({ value: r.id, label: r.name }))}
          />
        )}
      </Column>

      <SegmentedControl
        sliding={false}
        semantics="radio"
        aria-label={s.version}
        value={version}
        onValueChange={(v) => setChosen(v as Version)}
        buttons={[
          { value: "full", label: s.full, tone: "brand" as const },
          { value: "short", label: s.shortVersion, tone: "brand" as const },
        ]}
      />

      <Column as="ol" background="surface" radius="l" padding="24" gap="24" fillWidth>
        {items.map((item, i) => (
          <ExerciseRow key={item.id} item={item} n={i + 1} />
        ))}
      </Column>

      <Column gap="8">
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.load}</Text>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.home}</Text>
      </Column>

      <Row background="surface" radius="l" padding="20" gap="16" vertical="center" horizontal="between" s={{ direction: "column", horizontal: "start" }} fillWidth>
        <Text textVariant="body-default-m" onBackground="neutral-strong" wrap="pretty">{s.signIn}</Text>
        <Button size="m" prefixIcon="person" href={`${localePath(lang, "/login")}?next=${encodeURIComponent(pathname)}`}>{s.signInButton}</Button>
      </Row>
    </Column>
  );
}

function ExerciseRow({ item, n }: { item: Item; n: number }) {
  const { t } = useI18n();
  const s = t.tools.strength;
  const text = s.items[item.id];
  const dose = fill(s.dose[item.unit], { sets: item.sets, reps: item.reps });
  const down = item.downSeconds ? ` · ${fill(s.dose.down, { s: item.downSeconds })}` : "";
  return (
    <Row as="li" gap="16" vertical="start" fillWidth>
      <Row width="32" height="32" radius="full" background="brand-alpha-weak" center flex={0} style={{ flexShrink: 0 }}>
        <Text textVariant="label-strong-s" onBackground="brand-strong">{n}</Text>
      </Row>
      <Column gap="4" fillWidth>
        <Row gap="12" horizontal="between" vertical="baseline" wrap fillWidth>
          <Heading as="h3" textVariant="heading-strong-s">{text.name}</Heading>
          <Text textVariant="label-strong-m" onBackground="brand-strong">{dose}{down}</Text>
        </Row>
        <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{text.cue}</Text>
      </Column>
    </Row>
  );
}
