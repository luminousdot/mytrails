"use client";

import { Button, Column, Row, Text } from "@once-ui-system/core";
import { addDays, dayViews, mondayOf, weekOf } from "../../lib/coaching/days";
import { byOrder, dayText, type BoardApi } from "./boardKit";
import { Entry, WeekHead } from "./BoardMonth";
import { useWords } from "./useWords";

/** The coach on a phone: two weeks as a list. A month of 45 px days can't show a workout. */
export function BoardList({ b }: { b: BoardApi }) {
  const { lang, c } = useWords();
  const w = c.board;
  const first = mondayOf(b.s.focus);
  return (
    <Column fillWidth gap="32">
      {[first, addDays(first, 7)].map((monday) => (
        <Column key={monday} fillWidth gap="8">
          <WeekHead b={b} monday={monday} />
          {dayViews(weekOf(monday), b.s.plan, b.races).map((d) => {
            const entries = [...d.workouts, ...d.notes, ...(d.rest ? [d.rest] : [])].sort(byOrder);
            const own = b.runs.filter((r) => !r.plannedId && r.day === d.day);
            const today = d.day === b.s.today;
            return (
              <Row key={d.day} fillWidth gap="12" radius="l" padding="12" vertical="start"
                background={d.kind === "workouts" || own.length ? "surface" : undefined}>
                <Column style={{ flex: "0 0 52px" }}>
                  <Text textVariant="label-strong-s" onBackground={today ? "brand-medium" : "neutral-strong"}>
                    {today ? w.todayShort : dayText(d.day, lang, { weekday: "short" })}
                  </Text>
                  <Text textVariant="label-default-s" onBackground="neutral-medium">{dayText(d.day, lang, { day: "numeric", month: "short" })}</Text>
                </Column>
                <Column fillWidth minWidth="0" gap="8">
                  {d.races.map((r) => <Entry key={r.id} race={r} />)}
                  {[...entries, ...own].map((x) => (
                    <Column key={x.id} as="button" type="button" className="focus-ring" fillWidth minWidth="0" radius="m" onClick={() => b.open(x.id)}
                      style={{ border: 0, background: "none", color: "inherit", font: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }}>
                      {"kind" in x ? <Entry planned={x} run={b.runs.find((r) => r.plannedId === x.id)} /> : <Entry run={x} />}
                    </Column>
                  ))}
                  {!entries.length && !own.length && !d.races.length && <Text textVariant="body-default-s" onBackground="neutral-medium">{w.nothing}</Text>}
                </Column>
                {b.canPlan(d.day) && (
                  <Button size="s" variant="secondary" prefixIcon="plus" aria-label={`${w.add}, ${dayText(d.day, lang, { weekday: "long", day: "numeric", month: "long" })}`}
                    onClick={() => b.openDay(d.day)}>{w.add}</Button>
                )}
              </Row>
            );
          })}
        </Column>
      ))}
      <Row gap="8" horizontal="between">
        <Button size="s" variant="secondary" prefixIcon="chevronLeft" onClick={() => b.focus(addDays(first, -14))}>{w.earlier}</Button>
        <Button size="s" variant="secondary" suffixIcon="chevronRight" onClick={() => b.focus(addDays(first, 14))}>{w.later}</Button>
      </Row>
    </Column>
  );
}
