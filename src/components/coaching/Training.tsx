"use client";

import { Button, Column, Dialog, Heading, Icon, Row, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill, localePath, plural } from "../../i18n";
import { startBoard } from "../../lib/coaching/board";
import { addDays, dayViews, mainRace, mondayOf, type DayView, type Planned, type Race } from "../../lib/coaching/days";
import { daysBetween } from "../../lib/trail-tools";
import "./board.css";
import { byOrder, dayText, type BoardApi } from "./boardKit";
import { BoardMonth } from "./BoardMonth";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";
import { WorkoutDetail } from "./WorkoutDetail";

/**
 * The runner's calendar: today first, then the coach's month without its tools. On a phone,
 * the rest of the two weeks from `focus` as a list. A day opens in full. Gets only
 * what the runner may see (published, never private); `waiting` names days the
 * coach is still preparing, without saying what is on them.
 */
export function Training({ today, focus: start, items, waiting, races, coach, ended }: {
  today: string; focus: string; items: Planned[]; waiting: string[];
  races: (Race & { unlisted?: true })[]; coach: string | null; ended: boolean;
}) {
  const { lang, c } = useWords();
  const r = c.runner;
  const router = useRouter();
  const [focus, setFocus] = useState(start);
  const [openDay, setOpenDay] = useState<string | null>(null);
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
  const filled = (day: string) => items.some((p) => p.day === day) || races.some((x) => x.day === day);
  const nothing = () => {};
  const month: BoardApi = {
    s: { ...startBoard(today, items), focus }, races, workouts: [], pending: new Set(), readOnly: true, canPlan: () => false,
    // Another month is another load.
    focus: (day) => (day.slice(0, 7) === start.slice(0, 7) ? setFocus(day) : router.push(weekHref(day), { scroll: false })),
    open: (id) => { const p = items.find((x) => x.id === id); if (p) show(p.day); },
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

      {hasToday && (
        <Column as="section" aria-labelledby="today" fillWidth gap="16" background="surface" radius="l" padding="24" s={{ padding: "16" }}>
          <Column gap="4">
            <Heading as="h2" id="today" textVariant="heading-strong-l">{r.today}</Heading>
            <Text textVariant="body-default-s" onBackground="neutral-medium">{dayText(today, lang, { weekday: "long", day: "numeric", month: "long" })}</Text>
          </Column>
          <Day view={views.find((v) => v.day === today)!} big onOpen={() => show(today)} />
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
                <Row as="li" key={v.day} fillWidth gap="16" padding="16" radius="l" background={v.kind === "none" && !v.races.length && !v.notes.length ? undefined : "surface"}>
                  <Column minWidth={4} gap="2">
                    <Text textVariant="label-strong-s">{dayText(v.day, lang, { weekday: "short" })}</Text>
                    <Text textVariant="body-default-xs" onBackground="neutral-medium" style={{ whiteSpace: "nowrap" }}>{dayText(v.day, lang, { day: "numeric", month: "short" })}</Text>
                  </Column>
                  <Day view={v} onOpen={() => show(v.day)} />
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
        {openDay && <Day view={dayViews([openDay], items, races)[0]} full />}
      </Dialog>
    </Column>
  );
}

/** One day: races, workouts, shared notes, or rest / nothing. `full` has every step; otherwise a workout opens it. */
function Day({ view, big = false, full = false, onOpen }: { view: DayView; big?: boolean; full?: boolean; onOpen?: () => void }) {
  const { c, line, total, climb } = useWords();
  const r = c.runner;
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
      {entries.map((e) => e.kind === "workout" && e.workout ? full ? <WorkoutDetail key={e.id} workout={e.workout} /> : (
        <Column key={e.id} as="button" type="button" className="focus-ring" fillWidth minWidth="0" gap="8" radius="m" onClick={onOpen}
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
        </Column>
      ) : e.kind === "note" && e.note ? (
        <Column key={e.id} fillWidth gap="4" background="neutral-alpha-weak" radius="m" padding="12">
          <Text textVariant="label-strong-m">{e.note.title}</Text>
          {e.note.text && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-wrap" }}>{e.note.text}</Text>}
        </Column>
      ) : e.kind === "rest" ? (
        <Text key={e.id} textVariant="body-default-m" onBackground="neutral-medium">{r.rest}</Text>
      ) : null)}
      {!entries.length && !view.races.length && <Text textVariant="body-default-m" onBackground="neutral-weak">{r.nothing}</Text>}
    </Column>
  );
}
