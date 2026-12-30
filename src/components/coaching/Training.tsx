"use client";

import { Button, Column, Dialog, Heading, Icon, Row, Text, useToast } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill, localePath, plural } from "../../i18n";
import { startBoard } from "../../lib/coaching/board";
import { addDays, dayViews, mainRace, mondayOf, type DayView, type Planned, type Race } from "../../lib/coaching/days";
import { bestMatch, type FeedRun } from "../../lib/coaching/report";
import type { RunFile } from "../../lib/coaching/runFile";
import { daysBetween } from "../../lib/trail-tools";
import "./board.css";
import { byOrder, dayText, type BoardApi } from "./boardKit";
import { BoardMonth } from "./BoardMonth";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";
import { OutcomePill, RunResult } from "./RunResult";
import { loadDay } from "./api";
import { FilePick } from "./FilePick";
import { ReportDialog, type Reporting } from "./ReportDialog";
import { WorkoutDetail } from "./WorkoutDetail";

/**
 * The runner's calendar: today first, then the coach's month without its tools. On a phone,
 * the rest of the two weeks from `focus` as a list. A day opens in full. Gets only
 * what the runner may see (published, never private); `waiting` names days the
 * coach is still preparing, without saying what is on them.
 */
export function Training({ today, focus: start, items, runs: startRuns, waiting, races, coach, ended }: {
  today: string; focus: string; items: Planned[]; runs: FeedRun[]; waiting: string[];
  races: (Race & { unlisted?: true })[]; coach: string | null; ended: boolean;
}) {
  const { lang, c } = useWords();
  const r = c.runner;
  const router = useRouter();
  const [focus, setFocus] = useState(start);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [runs, setRuns] = useState(startRuns);
  const [reporting, setReporting] = useState<Reporting | null>(null);
  const { addToast } = useToast();
  const runOf = (p: Planned) => runs.find((x) => x.plannedId === p.id) ?? null;
  const monday = mondayOf(start);
  const days = Array.from({ length: 14 }, (_, i) => addDays(monday, i));
  const views = dayViews(days, items, races);
  const hasToday = days.includes(today);
  const main = mainRace(races);
  const mainLine = (() => {
    if (!main || main.day < today) return null;
    const n = daysBetween(today, main.day);
    if (n === 0) return fill(c.board.raceToday, { race: main.name });
    return fill(n < 7 ? plural(lang, n, c.board.raceInDays) : plural(lang, Math.round(n / 7), c.board.raceIn), { race: main.name });
  })();
  const weekHref = (day: string) => `${localePath(lang, "/coach/training")}?week=${day}`;
  // After the click that asked for it, or the dialog would take that same click as one outside it and close.
  const show = (day: string) => setTimeout(() => setOpenDay(day), 0);
  const open = (what: Reporting) => { setOpenDay(null); setTimeout(() => setReporting(what), 0); };
  const report = (p: Planned) => open({ planned: p, run: runOf(p) });
  const reported = (run: FeedRun, kept: boolean) => {
    setRuns((all) => [...(kept ? [run] : []), ...all.filter((x) => x.id !== run.id)]);
    setReporting(null);
    addToast({ tone: "success", message: kept ? c.report.saved : c.report.removed });
  };
  /** Finds the workout a file's run was, and asks how it went. */
  async function fromFile(file: RunFile) {
    const { status, data } = await loadDay(file.day, file.start);
    if (status === 401) return c.report.signedOut;
    if (status !== 200 || !data.planned || !data.runs) return c.report.dayFailed;
    if (data.twice) return fill(c.report.twice, { day: dayText(data.twice, lang, { weekday: "long", day: "numeric", month: "long" }) });
    const known = data.runs;
    const free = data.planned.filter((p) => !known.some((x) => x.plannedId === p.id && x.result?.start));
    const planned = bestMatch(free, file.seconds);
    open({ planned, run: known.find((x) => planned && x.plannedId === planned.id) ?? null, file, choices: { planned: free, runs: known } });
  }
  const extras = runs.filter((x) => !x.plannedId);
  const day = { today, extras, runOf, onReport: report, onExtra: (run: FeedRun) => open({ planned: null, run }) };
  // The last week's workouts nobody has heard about yet.
  const unreported = coach && start === today
    ? items.filter((p) => p.kind === "workout" && p.day < today && p.day >= addDays(today, -7) && !runOf(p)).reverse() : [];
  const filled = (day: string) => items.some((p) => p.day === day) || extras.some((x) => x.day === day) || races.some((x) => x.day === day);
  const nothing = () => {};
  const month: BoardApi = {
    s: { ...startBoard(today, items), focus }, races, workouts: [], runs, pending: new Set(), readOnly: true, canPlan: () => false,
    // Another month is another load.
    focus: (day) => (day.slice(0, 7) === start.slice(0, 7) ? setFocus(day) : router.push(weekHref(day), { scroll: false })),
    open: (id) => { const p = [...items, ...extras].find((x) => x.id === id); if (p) show(p.day); },
    openDay: (day) => { if (filled(day)) show(day); },
    pick: nothing, place: nothing, move: nothing, remove: nothing, publish: nothing, adjust: nothing, addRace: nothing,
  };
  const focusMonday = mondayOf(focus);
  const preparingFocus = coach && waiting.some((d) => mondayOf(d) === focusMonday);
  const weeks = [days.slice(0, 7), days.slice(7)];

  return (
    <Column fillWidth gap="32">
      <Column gap="8">
        <Heading as="h1" textVariant="heading-strong-l">{r.title}</Heading>
        {mainLine
          ? <Text textVariant="body-default-m" onBackground="neutral-medium">{mainLine}</Text>
          : (
            <Row gap="8" vertical="center" wrap>
              <Text textVariant="body-default-m" onBackground="neutral-medium">{r.noRace}</Text>
              <Button href={localePath(lang, "/coach/goals")} size="s" variant="tertiary">{r.addRace}</Button>
            </Row>
          )}
        {ended && <Text textVariant="body-default-m" onBackground="neutral-medium">{r.ended}</Text>}
      </Column>

      {coach && (
        <Column gap="8" maxWidth="s">
          <FilePick size="m" variant="secondary" onRun={fromFile}>{c.report.addFile}</FilePick>
          <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{c.report.addFileHint}</Text>
        </Column>
      )}

      {hasToday && (
        <Column as="section" aria-labelledby="today" fillWidth gap="16" background="surface" radius="l" padding="24" s={{ padding: "16" }}>
          <Column gap="4">
            <Heading as="h2" id="today" textVariant="heading-strong-l">{r.today}</Heading>
            <Text textVariant="body-default-s" onBackground="neutral-medium">{dayText(today, lang, { weekday: "long", day: "numeric", month: "long" })}</Text>
          </Column>
          <Day view={views.find((v) => v.day === today)!} big onOpen={() => show(today)} {...day} />
        </Column>
      )}

      {unreported.length > 0 && (
        <Column as="section" aria-labelledby="unreported" fillWidth gap="12">
          <Heading as="h2" id="unreported" textVariant="heading-strong-m">{r.unreported}</Heading>
          <Column as="ul" fillWidth gap="8" margin="0" padding="0" style={{ listStyle: "none" }}>
            {unreported.map((p) => (
              <Row as="li" key={p.id} fillWidth gap="12" padding="16" radius="l" background="surface" vertical="center" horizontal="between">
                <Column minWidth="0" gap="2">
                  <Text textVariant="label-strong-m" style={{ overflowWrap: "anywhere" }}>{p.workout?.name}</Text>
                  <Text textVariant="body-default-s" onBackground="neutral-medium">{dayText(p.day, lang, { weekday: "long", day: "numeric", month: "long" })}</Text>
                </Column>
                <Button size="s" variant="secondary" onClick={() => report(p)}
                  aria-label={`${c.report.finish}: ${p.workout?.name}, ${dayText(p.day, lang, { weekday: "long", day: "numeric", month: "long" })}`}>{c.report.finish}</Button>
              </Row>
            ))}
          </Column>
        </Column>
      )}

      <Column className="board-wide" fillWidth gap="8">
        {preparingFocus && <Text textVariant="body-default-m" onBackground="neutral-medium">{fill(r.waiting, { coach })}</Text>}
        <Row fillWidth><BoardMonth b={month} /></Row>
      </Column>

      <Column className="board-narrow" fillWidth gap="32">
      {weeks.map((week) => {
        const shown = week.filter((d) => !hasToday || d > today);
        if (!shown.length) return null;
        const preparing = coach && week.some((d) => waiting.includes(d));
        return (
          <Column as="section" key={week[0]} fillWidth gap="12" aria-label={fill(c.board.week, { from: dayText(week[0], lang, { day: "numeric", month: "short" }), to: dayText(week[6], lang, { day: "numeric", month: "short" }) })}>
            <Column gap="4">
              <Heading as="h2" textVariant="heading-strong-m">
                {fill(c.board.week, { from: dayText(week[0], lang, { day: "numeric", month: "short" }), to: dayText(week[6], lang, { day: "numeric", month: "short" }) })}
              </Heading>
              {preparing && <Text textVariant="body-default-m" onBackground="neutral-medium">{fill(r.waiting, { coach })}</Text>}
            </Column>
            <Column as="ol" fillWidth gap="8" margin="0" padding="0" style={{ listStyle: "none" }}>
              {views.filter((v) => shown.includes(v.day)).map((v) => (
                <Row as="li" key={v.day} fillWidth gap="16" padding="16" radius="l" background={v.kind === "none" && !filled(v.day) ? undefined : "surface"}>
                  <Column minWidth={4} gap="2">
                    <Text textVariant="label-strong-s">{dayText(v.day, lang, { weekday: "short" })}</Text>
                    <Text textVariant="body-default-xs" onBackground="neutral-medium" style={{ whiteSpace: "nowrap" }}>{dayText(v.day, lang, { day: "numeric", month: "short" })}</Text>
                  </Column>
                  <Day view={v} onOpen={() => show(v.day)} {...day} />
                </Row>
              ))}
            </Column>
          </Column>
        );
      })}

      <Row gap="8" horizontal="between">
        <Button href={weekHref(addDays(monday, -14))} size="s" variant="secondary" prefixIcon="chevronLeft">{r.earlier}</Button>
        {!hasToday && <Button href={localePath(lang, "/coach/training")} size="s" variant="tertiary">{c.board.today}</Button>}
        <Button href={weekHref(addDays(monday, 14))} size="s" variant="secondary" suffixIcon="chevronRight">{r.later}</Button>
      </Row>
      </Column>

      <Dialog open={!!openDay} onClose={() => setOpenDay(null)} closeLabel={r.close}
        title={openDay ? dayText(openDay, lang, { weekday: "long", day: "numeric", month: "long" }) : ""}>
        {openDay && <Day view={dayViews([openDay], items, races)[0]} full {...day} />}
      </Dialog>

      {reporting && (
        <ReportDialog key={reporting.file?.start ?? reporting.planned?.id ?? reporting.run?.id} {...reporting} coach={coach} onClose={() => setReporting(null)}
          onSaved={(run) => reported(run, true)} onRemoved={(run) => reported(run, false)} />
      )}
    </Column>
  );
}

/** One day: races, workouts, shared notes, or rest / nothing. `full` has every step; otherwise a workout opens it. */
function Day({ view, big = false, full = false, onOpen, today, extras, runOf, onReport, onExtra }: {
  view: DayView; big?: boolean; full?: boolean; onOpen?: () => void;
  today: string; /** Runs nobody planned. */ extras: FeedRun[];
  runOf: (p: Planned) => FeedRun | null; onReport: (p: Planned) => void; onExtra: (run: FeedRun) => void;
}) {
  const { c, line, total, climb } = useWords();
  const r = c.runner;
  const own = extras.filter((x) => x.day === view.day);
  const entries = [...view.workouts, ...view.notes, ...(view.rest ? [view.rest] : [])].sort(byOrder);
  return (
    <Column fillWidth minWidth="0" gap={big ? "16" : "12"}>
      {view.races.map((race) => (
        <Row key={race.id} gap="8" vertical="center">
          <Icon name="trophy" size="s" onBackground={race.main ? "brand-strong" : "neutral-medium"} />
          <Text textVariant={race.main ? "label-strong-m" : "label-default-m"}>{race.name}</Text>
          <Text textVariant="body-default-s" onBackground="neutral-medium">{race.main ? r.mainRace : r.race}</Text>
        </Row>
      ))}
      {entries.map((e) => e.kind === "workout" && e.workout ? (
        <Column key={e.id} fillWidth minWidth="0" gap="16">
        {full ? <WorkoutDetail workout={e.workout} /> : <Column as="button" type="button" className="focus-ring" fillWidth minWidth="0" gap="8" radius="m" onClick={onOpen}
          style={{ border: 0, background: "none", color: "inherit", font: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }}>
          <Row fillWidth horizontal="between" gap="12" wrap>
            <Text textVariant={big ? "heading-strong-m" : "label-strong-m"}>{e.workout.name}</Text>
            <Text textVariant="label-default-m" onBackground="neutral-medium" data-tabular>
              {[total(e.workout.items), climb(e.workout.items)].filter(Boolean).join(" · ")}
            </Text>
          </Row>
          <WorkoutBars items={e.workout.items} size={big ? "l" : "s"} />
          <Text textVariant="body-default-m" wrap="pretty">{line(e.workout.items)}</Text>
          {e.workout.notes && <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty" style={{ whiteSpace: "pre-wrap" }}>{e.workout.notes}</Text>}
        </Column>}
        {e.day <= today && <Reported run={runOf(e)} big={big || full} onReport={() => onReport(e)} />}
        </Column>
      ) : e.kind === "note" && e.note ? (
        <Column key={e.id} fillWidth gap="4" background="neutral-alpha-weak" radius="m" padding="12">
          <Text textVariant="label-strong-m">{e.note.title}</Text>
          {e.note.text && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-wrap" }}>{e.note.text}</Text>}
        </Column>
      ) : e.kind === "rest" ? (
        <Text key={e.id} textVariant="body-default-m" onBackground="neutral-medium">{r.rest}</Text>
      ) : null)}
      {own.map((run) => (
        <Column key={run.id} fillWidth minWidth="0" gap={big || full ? "16" : "12"}>
          <Text textVariant={big ? "heading-strong-m" : "label-strong-m"} style={{ overflowWrap: "anywhere" }}>{run.workout.name}</Text>
          <Reported run={run} big={big || full} onReport={() => onExtra(run)} />
        </Column>
      ))}
      {!entries.length && !view.races.length && !own.length && <Text textVariant="body-default-m" onBackground="neutral-weak">{r.nothing}</Text>}
    </Column>
  );
}

/** What the runner reported about a workout, or the way to do it. */
function Reported({ run, big, onReport }: { run: FeedRun | null; big: boolean; onReport: () => void }) {
  const { c } = useWords();
  if (!run) return <Row><Button size={big ? "m" : "s"} variant={big ? "primary" : "secondary"} prefixIcon="check" onClick={onReport}>{c.report.finish}</Button></Row>;
  return (
    <Column fillWidth gap="12" padding={big ? "16" : "12"} radius="m" background="neutral-alpha-weak">
      <Row fillWidth horizontal="between" vertical="center" gap="8">
        <OutcomePill outcome={run.outcome} />
        <Button size="s" variant="tertiary" onClick={onReport}>{c.report.change}</Button>
      </Row>
      <RunResult run={run} />
      {run.note && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{run.note}</Text>}
    </Column>
  );
}
