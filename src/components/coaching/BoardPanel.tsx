"use client";

import { Button, Column, DateInput, Heading, Icon, Input, Row, Tag, Text } from "@once-ui-system/core";
import { useState, type DragEvent } from "react";
import { fill, intlLocale, localePath } from "../../i18n";
import { matches } from "../../lib/coaching/describe";
import type { Planned } from "../../lib/coaching/days";
import type { FeedRun } from "../../lib/coaching/report";
import type { SavedWorkout } from "../../lib/coaching/library";
import { dayText, type BoardApi } from "./boardKit";
import { OutcomePill, RunResult } from "./RunResult";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

/** One library workout: drag it to a day, or click it and then a day. */
export function PickWorkout({ workout, on, onPick }: { workout: SavedWorkout; on: boolean; onPick: () => void }) {
  const { total } = useWords();
  return (
    <Column as="button" type="button" className="focus-ring" aria-pressed={on} draggable
      onDragStart={(e: DragEvent) => { e.dataTransfer.setData("text/plain", `workout:${workout.id}`); e.dataTransfer.effectAllowed = "copy"; }}
      onClick={onPick} fillWidth minWidth="0" radius="l" padding="12" gap="8" background={on ? "brand-alpha-medium" : "neutral-alpha-weak"}
      style={{ cursor: "grab", border: 0, color: "inherit", font: "inherit", textAlign: "left" }}>
      <Row fillWidth horizontal="between" gap="8">
        <Text textVariant="label-strong-s">{workout.name}</Text>
        <Text textVariant="label-default-s" data-tabular style={{ whiteSpace: "nowrap" }}>{total(workout.items)}</Text>
      </Row>
      <WorkoutBars items={workout.items} />
    </Column>
  );
}

/** The library, searchable, to pick from. */
export function PickList({ b, onPick }: { b: BoardApi; onPick: (w: SavedWorkout) => void }) {
  const { lang, c } = useWords();
  const w = c.board;
  const [query, setQuery] = useState("");
  if (!b.workouts.length)
    return (
      <Column gap="12">
        <Text textVariant="body-default-s" onBackground="neutral-medium">{w.emptyLibrary}</Text>
        <Row><Button size="s" variant="secondary" href={localePath(lang, "/coach/library")}>{w.openLibrary}</Button></Row>
      </Column>
    );
  const shown = b.workouts.filter((x) => matches(x, query));
  return (
    <Column fillWidth gap="8">
      <Input id="board-search" size="xs" label={w.search} value={query} onChange={(e) => setQuery(e.target.value)} prefix={<Icon name="search" size="xs" />} />
      {shown.map((x) => <PickWorkout key={x.id} workout={x} on={b.s.picked === x.id} onPick={() => onPick(x)} />)}
    </Column>
  );
}

/** What a planned day entry is, with what can be done to it. Used in the side panel and in a dialog on phones. */
// The date field works in the browser's local dates; the plan in YYYY-MM-DD days.
const asDate = (day: string) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
const ofDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function PlannedDetail({ b, planned, onBack, backLabel }: { b: BoardApi; planned: Planned; onBack: () => void; backLabel?: string }) {
  const { lang, c, line, total, climb } = useWords();
  const w = c.board;
  const busy = b.pending.has(planned.id);
  const run = b.runs.find((r) => r.plannedId === planned.id);
  const isPrivate = planned.kind === "note" && !!planned.note?.private;
  const title = planned.kind === "workout" ? planned.workout?.name : planned.kind === "note" ? planned.note?.title : w.rest;
  return (
    <Column fillWidth gap="12">
      <Text textVariant="body-default-s" onBackground="neutral-medium">{dayText(planned.day, lang, { weekday: "long", day: "numeric", month: "long" })}</Text>
      <Heading as="h2" textVariant="heading-strong-m">{title}</Heading>
      {planned.kind === "workout" && planned.workout && (
        <>
          <WorkoutBars items={planned.workout.items} size="l" />
          <Text textVariant="body-default-m">{line(planned.workout.items)}</Text>
          <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>
            {[total(planned.workout.items), climb(planned.workout.items)].filter(Boolean).join(" · ")}
          </Text>
          {planned.workout.notes && <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{planned.workout.notes}</Text>}
        </>
      )}
      {planned.kind === "note" && planned.note?.text && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-wrap" }}>{planned.note.text}</Text>}
      <Row gap="8" wrap>
        {isPrivate
          ? <Tag size="s" prefixIcon="lock">{w.onlyMe}</Tag>
          : <Tag size="s" tone={planned.status === "published" ? "brand" : "neutral"}>{planned.status === "published" ? w.published : w.draft}</Tag>}
      </Row>
      {run && <Said run={run} />}
      {b.canPlan(planned.day) && (
        <DateInput id={`move-${planned.id}`} label={w.moveTo} locale={intlLocale[lang]} disabled={busy} value={asDate(planned.day)}
          minDate={asDate(b.s.today)} onValueChange={(d: Date) => {
            const day = ofDate(d);
            if (day !== planned.day && b.canPlan(day)) b.move(planned, day);
          }} />
      )}
      <Row gap="8" wrap paddingTop="8">
        {planned.kind === "workout" && planned.workout && <Button size="s" variant="secondary" prefixIcon="edit" disabled={busy} onClick={() => b.adjust(planned)}>{w.adjust}</Button>}
        {planned.status === "draft" && !isPrivate && <Button size="s" loading={busy} disabled={busy} onClick={() => b.publish([planned])}>{w.publish}</Button>}
        <Button size="s" variant="secondary" disabled={busy} onClick={() => b.remove(planned)}>{w.remove}</Button>
        <Button size="s" variant="tertiary" onClick={onBack}>{backLabel ?? w.back}</Button>
      </Row>
    </Column>
  );
}

/** What the runner reported. */
function Said({ run }: { run: FeedRun }) {
  return (
    <Column fillWidth gap="12" padding="12" radius="l" background="neutral-alpha-weak">
      <Row><OutcomePill outcome={run.outcome} /></Row>
      <RunResult run={run} />
      {run.note && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{run.note}</Text>}
    </Column>
  );
}

/** A run nobody planned. There is nothing to change about it, only to read. */
export function ExtraDetail({ run, onBack, backLabel }: { run: FeedRun; onBack: () => void; backLabel?: string }) {
  const { lang, c } = useWords();
  return (
    <Column fillWidth gap="12">
      <Text textVariant="body-default-s" onBackground="neutral-medium">{dayText(run.day, lang, { weekday: "long", day: "numeric", month: "long" })}</Text>
      <Heading as="h2" textVariant="heading-strong-m" style={{ overflowWrap: "anywhere" }}>{run.workout.name}</Heading>
      <Said run={run} />
      <Row paddingTop="8"><Button size="s" variant="tertiary" onClick={onBack}>{backLabel ?? c.board.back}</Button></Row>
    </Column>
  );
}

/** The left side on a computer: the library to plan from, or the entry that is open. */
export function BoardPanel({ b }: { b: BoardApi }) {
  const { c } = useWords();
  const w = c.board;
  const open = b.s.open ? b.s.plan.find((p) => p.id === b.s.open) : null;
  if (open) return <PlannedDetail b={b} planned={open} onBack={() => b.open(null)} />;
  const extra = b.s.open ? b.runs.find((r) => !r.plannedId && r.id === b.s.open) : null;
  if (extra) return <ExtraDetail run={extra} onBack={() => b.open(null)} />;
  const picked = b.workouts.find((x) => x.id === b.s.picked);
  return (
    <Column fillWidth gap="12">
      <Heading as="h2" textVariant="heading-strong-s">{w.library}</Heading>
      <Row fillWidth gap="8" vertical="center" wrap>
        <Text textVariant="body-default-s" onBackground="neutral-medium" aria-live="polite" wrap="pretty">
          {picked ? fill(w.picked, { name: picked.name }) : w.hint}
        </Text>
        {picked && <Button size="s" variant="tertiary" onClick={() => b.pick(null)}>{w.cancelPick}</Button>}
      </Row>
      <PickList b={b} onPick={(x) => b.pick(b.s.picked === x.id ? null : x.id)} />
    </Column>
  );
}
