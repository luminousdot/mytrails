"use client";

import { Button, Checkbox, Column, Feedback, Heading, Icon, NumberInput, Row, SegmentedControl, Select, SmartLink, Text } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { fill, localePath, plural } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatDate, toDate } from "../../lib/race-utils";
import { useSavedRaces } from "../../lib/saved-races";
import {
  addWeightHint, adviceFor, seasonFor, sessionFor, sessionsThisWeek,
  type ExerciseId, type Item, type LoggedSession, type Planner, type SeasonRace, type StrengthLog, type Version,
} from "../../lib/strength";
import { readPending, savePending, useStrengthLog, type FinishResult } from "../../lib/strength-log";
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
  return { id: r.id, date: r.date_start, end: r.date_end ?? r.date_start, km: Math.max(0, ...r.distances.map((d) => d.distance_km ?? 0)) };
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
  const sets = advice?.sets ?? 3;
  const items = sessionFor(version, sets);

  // Logging, for signed-in runners: weights start from last time, ticks start empty.
  const { log, state, signedIn, finish, retry } = useStrengthLog();
  const [draft, setDraft] = useState<Partial<Record<ExerciseId, number>>>({});
  const [clean, setClean] = useState<ExerciseId[]>([]);
  const [status, setStatus] = useState<FinishResult | "saving" | "restored" | null>(null);

  // Back from signing in with a session that couldn't be saved: put it back in the form.
  useEffect(() => {
    if (state !== "ready") return;
    const pending = readPending();
    if (!pending) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring once from sessionStorage after the log loads
    setDraft(pending.weights);
    setClean(pending.clean);
    setChosen(pending.version);
    setStatus("restored");
  }, [state]);
  const weightOf = (id: ExerciseId) => draft[id] ?? log?.weights[id] ?? 0;

  const onFinish = async () => {
    if (!today) return;
    const shown = items.flatMap((i) => (i.weighted ? [i.id as ExerciseId] : []));
    const done: LoggedSession = {
      date: today,
      version,
      sets: version === "short" ? 2 : sets,
      weights: Object.fromEntries(shown.map((id) => [id, weightOf(id)])),
      clean: clean.filter((id) => shown.includes(id)),
    };
    setStatus("saving");
    const result = await finish(done);
    setStatus(result);
    if (result === "ok") {
      setClean([]);
      setDraft({});
      savePending(null);
    }
    // Keep it in this tab, so signing in again doesn't lose it.
    if (result === "signed-out") savePending(done);
  };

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

      {log && today && advice && <WeekRow done={sessionsThisWeek(log, today)} target={advice.target} extra={advice.extra} />}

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
          <ExerciseRow
            key={item.id}
            item={item}
            n={i + 1}
            log={log}
            weight={item.weighted ? weightOf(item.id as ExerciseId) : undefined}
            onWeight={(kg) => setDraft((d) => ({ ...d, [item.id]: kg }))}
            clean={clean.includes(item.id as ExerciseId)}
            onClean={(on) => setClean((c) => (on ? [...c, item.id as ExerciseId] : c.filter((x) => x !== item.id)))}
          />
        ))}
      </Column>

      <Column gap="8">
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.load}</Text>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.home}</Text>
      </Column>

      {log ? (
        <Column gap="16" fillWidth>
          <Row gap="16" vertical="center" wrap>
            <Button size="l" prefixIcon="check" loading={status === "saving"} disabled={status === "saving"} onClick={onFinish}>{s.finish}</Button>
            {status === "ok" && <Text textVariant="body-default-m" onBackground="brand-medium" role="status">{s.saved}</Text>}
            {status === "restored" && <Text textVariant="body-default-m" onBackground="brand-medium" role="status">{s.restored}</Text>}
          </Row>
          {status === "error" && <Feedback tone="warning" description={s.saveError} />}
          {log.sessions.length > 0 && <History log={log} />}
        </Column>
      ) : null}

      {signedIn && state === "error" && (
        <Feedback tone="warning" description={s.loadError}>
          <Row paddingTop="8">
            <Button size="s" variant="secondary" prefixIcon="refresh" onClick={retry}>{s.retry}</Button>
          </Row>
        </Feedback>
      )}

      {(!signedIn || state === "expired" || status === "signed-out") && (
        <Row background="surface" radius="l" padding="20" gap="16" vertical="center" horizontal="between" s={{ direction: "column", horizontal: "start" }} fillWidth>
          <Text textVariant="body-default-m" onBackground="neutral-strong" wrap="pretty">{status === "signed-out" ? s.signedOut : state === "expired" ? s.expired : s.signIn}</Text>
          <Button size="m" prefixIcon="person" href={`${localePath(lang, "/login")}?next=${encodeURIComponent(pathname)}`}>{s.signInButton}</Button>
        </Row>
      )}
    </Column>
  );
}

function ExerciseRow({ item, n, log, weight, onWeight, clean, onClean }: {
  item: Item;
  n: number;
  log: StrengthLog | null;
  weight?: number;
  onWeight: (kg: number) => void;
  clean: boolean;
  onClean: (on: boolean) => void;
}) {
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
        {log && item.weighted && weight != null && (
          <Row gap="16" vertical="center" paddingTop="8" wrap>
            <NumberInput
              id={`kg-${item.id}`}
              size="xs"
              label={s.kg}
              description={s.bodyweight}
              min={0}
              max={300}
              step={0.5}
              value={weight}
              onValueChange={onWeight}
              fillWidth={false}
              style={{ maxWidth: "10rem" }}
            />
            <Checkbox label={s.clean} checked={clean} onCheckedChange={onClean} />
          </Row>
        )}
        {log && item.weighted && addWeightHint(log, item.id as ExerciseId) && (
          <Row gap="8" vertical="center">
            <Icon name="trendUp" size="s" onBackground="brand-medium" />
            <Text textVariant="body-default-s" onBackground="brand-medium">{s.addWeight}</Text>
          </Row>
        )}
      </Column>
    </Row>
  );
}

/** Dots for this week: solid when done, the optional extra session lighter. */
function WeekRow({ done, target, extra }: { done: number; target: number; extra: number }) {
  const { t } = useI18n();
  const s = t.tools.strength;
  const total = Math.max(target + extra, done);
  if (total === 0) return null;
  return (
    <Row gap="12" vertical="center" wrap>
      <Text textVariant="label-strong-m" onBackground="neutral-strong">{s.week}</Text>
      <Row gap="8" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <Row
            key={i}
            width="16"
            height="16"
            radius="full"
            background={i < done ? "brand-strong" : i < target ? "brand-alpha-medium" : "neutral-alpha-weak"}
          />
        ))}
      </Row>
      <Text textVariant="body-default-s" onBackground="neutral-medium">
        {target > 0 && done >= target ? s.weekDone : fill(s.weekCount, { done, target })}
      </Text>
    </Row>
  );
}

/** The last few sessions, newest first. */
function History({ log }: { log: StrengthLog }) {
  const { lang, t } = useI18n();
  const s = t.tools.strength;
  const recent = log.sessions.slice(-5).reverse();
  return (
    <Column gap="8" fillWidth>
      <Heading as="h3" textVariant="heading-strong-s">{s.history}</Heading>
      <Column as="ul" gap="4">
        {recent.map((x, i) => (
          <Row as="li" key={`${x.date}-${i}`} gap="12" wrap>
            <Text textVariant="body-default-s" onBackground="neutral-strong">
              {formatDate(lang, toDate(x.date), { day: "numeric", month: "short" })} · {x.version === "full" ? s.historyFull : s.historyShort}
            </Text>
            <Text textVariant="body-default-s" onBackground="neutral-medium">
              {Object.entries(x.weights).map(([id, kg]) => `${s.items[id as ExerciseId].name} ${kg} kg`).join(" · ")}
            </Text>
          </Row>
        ))}
      </Column>
    </Column>
  );
}
