"use client";

import { Button, Column, Icon, Row, Text } from "@once-ui-system/core";
import { Calendar, viewDays, type CalendarEvent } from "@once-ui-system/core/calendar";
import type { CSSProperties, DragEvent } from "react";
import { fill } from "../../i18n";
import { addDays, mondayOf, weekLoad, type Planned, type Race } from "../../lib/coaching/days";
import type { FeedRun } from "../../lib/coaching/report";
import { clock, totals } from "../../lib/coaching/workout";
import { byOrder, dayText, phaseFor, type BoardApi } from "./boardKit";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

const local = (day: string) => new Date(`${day}T00:00:00`);
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A week's planned time, distance and climb, and the way to publish its drafts. Private notes never count. */
export function WeekHead({ b, monday }: { b: BoardApi; monday: string }) {
  const { lang, t, c, total, climb } = useWords();
  const w = c.board;
  const sunday = addDays(monday, 6);
  const { items, drafts } = weekLoad(b.s.plan.filter((p) => p.day >= monday && p.day <= sunday));
  const meters = totals(items).meters;
  const busy = drafts.some((d) => b.pending.has(d.id));
  const phase = phaseFor(b.races, b.s.today, monday);
  return (
    <Row fillWidth horizontal="between" vertical="center" gap="8" minHeight="32" wrap>
      <Row gap="16" vertical="center" wrap>
        <Text as="h2" textVariant="heading-strong-s">
          {fill(w.week, { from: dayText(monday, lang, { day: "numeric", month: "short" }), to: dayText(sunday, lang, { day: "numeric", month: "short" }) })}
        </Text>
        {phase && <Text textVariant="label-default-s" onBackground="brand-medium">{fill(w.phase, { phase: t.tools.season.phases[phase] })}</Text>}
        {items.length > 0 && (
          <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>
            {[fill(w.planned, { time: total(items) }), meters ? fill(w.distance, { km: (meters / 1000).toLocaleString(lang, { maximumFractionDigits: 1 }) }) : "", climb(items)]
              .filter(Boolean).join(" · ")}
          </Text>
        )}
      </Row>
      {drafts.length > 0 && <Button size="s" loading={busy} disabled={busy} onClick={() => b.publish(drafts)}>{fill(w.publishWeek, { n: drafts.length })}</Button>}
    </Row>
  );
}

type Ev = CalendarEvent & { planned?: Planned; race?: Race; run?: FeedRun };

/** How one entry shows inside a day. */
export function Entry({ planned, race, run, plain = false }: { planned?: Planned; race?: Race; /** What was reported about it. */ run?: FeedRun; /** Without draft or published. */ plain?: boolean }) {
  const { c, total } = useWords();
  const w = c.board;
  if (race)
    return (
      <Row as="span" gap="4" vertical="center" minWidth="0">
        <Icon name="trophy" size="xs" onBackground={race.main ? "brand-strong" : "neutral-medium"} />
        <Text textVariant={race.main ? "label-strong-s" : "label-default-s"} onBackground={race.main ? "brand-strong" : "neutral-strong"} truncate>{race.name}</Text>
      </Row>
    );
  if (!planned && !run) return null;
  if (!planned)
    return (
      <Column as="span" fillWidth minWidth="0" gap="4">
        <Text textVariant="label-strong-s" truncate>{run!.workout.name}</Text>
        {run!.result?.seconds && <Text textVariant="label-default-s" data-tabular>{clock(run!.result.seconds)}</Text>}
        <Mark run={run!} />
      </Column>
    );
  if (planned.kind === "rest") return <Text data-rest textVariant="label-default-s" onBackground="neutral-medium">{w.rest}</Text>;
  if (planned.kind === "note")
    return (
      <Row as="span" gap="4" vertical="center" minWidth="0">
        {planned.note?.private && <Icon name="lock" size="xs" onBackground="neutral-medium" aria-label={w.onlyMe} />}
        <Text textVariant="label-default-s" truncate>{planned.note?.title}</Text>
      </Row>
    );
  const items = planned.workout?.items ?? [];
  return (
    <Column as="span" fillWidth minWidth="0" gap="4">
      <Text textVariant="label-strong-s" truncate>{planned.workout?.name}</Text>
      <span style={{ opacity: planned.status === "draft" ? 0.55 : 1 }}><WorkoutBars items={items} /></span>
      <Text textVariant="label-default-s" data-tabular>{total(items)}</Text>
      {run ? (
        <Mark run={run} />
      ) : !plain && <Text textVariant="label-default-s" onBackground="neutral-medium">{planned.status === "draft" ? w.draft : w.published}</Text>}
    </Column>
  );
}

/** How it went, in a word. */
function Mark({ run }: { run: FeedRun }) {
  const { c } = useWords();
  return (
    <Row as="span" gap="4" vertical="center">
      {run.outcome === "done" && !run.pain && <Icon name="check" size="xs" onBackground="brand-medium" />}
      {run.pain && <Icon name="warning" size="xs" onBackground="brand-medium" aria-label={c.feed.pain} />}
      <Text textVariant="label-strong-s" onBackground={run.outcome === "done" ? "brand-medium" : "neutral-strong"}>{c.feed.outcome[run.outcome]}</Text>
    </Row>
  );
}

/** The calendar on a computer: Once UI's month. The runner's is read-only; a coach can drag a workout from the library to a day, or click one and then a day. */
export function BoardMonth({ b }: { b: BoardApi }) {
  const { lang, c } = useWords();
  const w = c.board;
  const date = local(b.s.focus);
  const cells = viewDays("month", date, 1);
  // Marks the day a workout would land on while it is dragged.
  const mark = (root: Element, cell: Element | null) =>
    root.querySelectorAll("[role=gridcell][data-drop]").forEach((x) => x !== cell && x.removeAttribute("data-drop"));
  const dayAt = (e: DragEvent) => {
    const all = [...e.currentTarget.querySelectorAll("[role=gridcell]")];
    const cell = (e.target as Element).closest("[role=gridcell]");
    const i = cell ? all.indexOf(cell) : -1;
    return i < 0 || !cells[i] ? null : key(cells[i]);
  };
  const events: Ev[] = [
    ...b.races.map((r) => ({ id: `race:${r.id}`, title: r.name, start: local(r.day), end: local(addDays(r.day, 1)), allDay: true, editable: false, race: r })),
    ...[...b.s.plan].sort(byOrder).map((p) => {
      const title = p.kind === "workout" ? (p.workout?.name ?? "") : p.kind === "note" ? (p.note?.title ?? "") : w.rest;
      return { id: p.id, title, start: local(p.day), end: local(addDays(p.day, 1)), allDay: true, editable: b.canPlan(p.day), planned: p, run: b.runs.find((r) => r.plannedId === p.id) };
    }),
    ...b.runs.filter((r) => !r.plannedId).map((r) => ({ id: r.id, title: r.workout.name, start: local(r.day), end: local(addDays(r.day, 1)), allDay: true, editable: false, run: r })),
  ];
  return (
    <Column className="training-month" gap="16" minWidth="0" style={{ flex: "1 1 0", width: "100%" }}
      onDragOver={(e: DragEvent) => {
        const day = dayAt(e);
        const cell = (e.target as Element).closest("[role=gridcell]");
        mark(e.currentTarget, day && b.canPlan(day) ? cell : null);
        if (day && b.canPlan(day) && cell) {
          e.preventDefault();
          e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === "move" ? "move" : "copy";
          cell.setAttribute("data-drop", "true");
        }
      }}
      onDragLeave={(e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) mark(e.currentTarget, null); }}
      onDrop={(e: DragEvent) => {
        mark(e.currentTarget, null);
        const day = dayAt(e);
        const data = e.dataTransfer.getData("text/plain");
        if (!day || !b.canPlan(day)) return;
        if (data.startsWith("workout:")) { e.preventDefault(); b.place(day, data.slice(8)); }
        // A planned item dragged from its day moves; Once UI's month has no drag of its own.
        const moving = data.startsWith("planned:") ? b.s.plan.find((p) => p.id === data.slice(8)) : undefined;
        if (moving) { e.preventDefault(); if (moving.day !== day) b.move(moving, day); }
      }}>
      <WeekHead b={b} monday={mondayOf(b.s.focus)} />
      <Calendar<Ev> className="training-calendar" events={events} views={["month"]} date={date} weekStartsOn={1}
        onDateChange={(d) => b.focus(key(d))} locale={lang === "sr" ? "sr-Latn-RS" : "en-GB"} now={local(b.s.today)} maxEventsPerDay={3}
        labels={{ today: w.today, previous: w.previous, next: w.next, allDay: w.allDay, more: (n) => fill(w.more, { n }) }} aria-label={w.label}
        style={{ "--calendar-line": "transparent" } as CSSProperties}
        onEventSelect={(e) => { b.focus(e.planned?.day ?? e.race?.day ?? e.run?.day ?? b.s.focus); if (e.planned) b.open(e.planned.id); else if (e.run) b.open(e.run.id); else if (e.race) b.openDay(e.race.day); }}
        onSlotSelect={({ start }) => {
          const day = key(start);
          b.focus(day);
          if (b.s.picked && b.canPlan(day)) b.place(day, b.s.picked);
          else b.openDay(day);
        }}
        renderEvent={(e) => e.planned && e.editable !== false ? (
          <span draggable style={{ display: "block", minWidth: 0, cursor: "grab" }}
            onDragStart={(d: DragEvent) => { d.stopPropagation(); d.dataTransfer.setData("text/plain", `planned:${e.planned!.id}`); d.dataTransfer.effectAllowed = "move"; }}>
            <Entry planned={e.planned} run={e.run} />
          </span>
        ) : <Entry planned={e.planned} race={e.race} run={e.run} plain={b.readOnly} />} />
    </Column>
  );
}
