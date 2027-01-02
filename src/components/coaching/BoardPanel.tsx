"use client";

import { Button, Column, DateInput, Heading, Row, Tag, Text } from "@once-ui-system/core";
import { intlLocale } from "../../i18n";
import type { Planned } from "../../lib/coaching/days";
import { dayText, type BoardApi } from "./boardKit";
import { OutcomePill, RunResult } from "./RunResult";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";
import { WorkoutList, type Typed } from "./WorkoutList";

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
      {run && (
        <Column fillWidth gap="12" padding="12" radius="l" background="neutral-alpha-weak">
          <Row><OutcomePill outcome={run.outcome} /></Row>
          <RunResult run={run} />
          {run.note && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{run.note}</Text>}
        </Column>
      )}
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

/** Beside the calendar on a computer: the workouts to plan from, or the entry that is open. */
export function BoardPanel({ b, typed, onClose }: { b: BoardApi; typed: Typed; onClose: () => void }) {
  const open = b.s.open ? b.s.plan.find((p) => p.id === b.s.open) : null;
  if (open) return <Column fill overflowY="auto" padding="20"><PlannedDetail b={b} planned={open} onBack={() => b.open(null)} /></Column>;
  return <WorkoutList b={b} typed={typed} onPick={(x) => b.pick(b.s.picked === x.id ? null : x.id)} onClose={onClose} />;
}
