"use client";

import { Accordion, Button, Column, Heading, Icon, IconButton, Input, Row, Text, Textarea } from "@once-ui-system/core";
import { useState, type DragEvent } from "react";
import { fill, localePath } from "../../i18n";
import { grouped, type Group } from "../../lib/coaching/groups";
import type { SavedWorkout } from "../../lib/coaching/library";
import { MAX_TEXT } from "../../lib/coaching/limits";
import type { BoardApi } from "./boardKit";
import { useAside } from "./CoachShell";
import { Live } from "./Live";
import { Note } from "./Note";
import type { Typing } from "./useTyping";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

/**
 * The panel's box and open groups, kept by the calendar so they survive looking at a planned
 * entry. `typing` makes a workout from the text; null when the server can't.
 */
export type Typed = {
  query: string; setQuery: (query: string) => void;
  open: Group[]; setOpen: (change: (open: Group[]) => Group[]) => void;
  typing: Typing | null;
};

/** One library workout: drag it to a day, or click it and then a day. Picked, it also says what is in it. */
function PickWorkout({ workout, on, onPick }: { workout: SavedWorkout; on: boolean; onPick: () => void }) {
  const { total, line } = useWords();
  return (
    <Column as="button" type="button" className="focus-ring" aria-pressed={on} draggable
      onDragStart={(e: DragEvent) => { e.dataTransfer.setData("text/plain", `workout:${workout.id}`); e.dataTransfer.effectAllowed = "copy"; }}
      onClick={onPick} fillWidth minWidth="0" radius="l" padding="12" gap="8" background={on ? "brand-alpha-medium" : "neutral-alpha-weak"}
      style={{ cursor: "grab", border: 0, color: "inherit", font: "inherit", textAlign: "left" }}>
      <Row fillWidth horizontal="between" gap="8">
        <Text textVariant="label-strong-s" style={{ overflowWrap: "anywhere" }}>{workout.name}</Text>
        <Text textVariant="label-default-s" data-tabular style={{ whiteSpace: "nowrap" }}>{total(workout.items)}</Text>
      </Row>
      <WorkoutBars items={workout.items} />
      {on && (
        <Column fillWidth gap="4">
          <Text textVariant="body-default-s">{line(workout.items)}</Text>
          {workout.notes && <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{workout.notes}</Text>}
        </Column>
      )}
    </Column>
  );
}

/**
 * The library in groups that open, with a box to search it. Beside the calendar (with
 * `typed`) the box sits at the bottom, and can also turn what was typed into a workout.
 * In a day's dialog it is only a search field on top.
 */
export function WorkoutList({ b, onPick, typed, onClose }: { b: BoardApi; onPick: (w: SavedWorkout) => void; typed?: Typed; onClose?: () => void }) {
  const { lang, c } = useWords();
  const w = c.workouts;
  const { docked } = useAside();
  const [own, setOwn] = useState("");
  const [ownOpen, setOwnOpen] = useState<Group[]>([]);
  const { open, setOpen } = typed ?? { open: ownOpen, setOpen: setOwnOpen };
  const query = typed?.query ?? own;
  const searching = !!query.trim();
  const groups = grouped(b.workouts, query);
  const picked = b.workouts.find((x) => x.id === b.s.picked);
  const typing = typed?.typing;

  const list = !b.workouts.length && !searching ? (
    <Column gap="12" paddingX="8">
      <Text textVariant="body-default-s" onBackground="neutral-medium">{c.board.emptyLibrary}</Text>
      <Row><Button size="s" variant="secondary" href={localePath(lang, "/coach/library")}>{c.board.openLibrary}</Button></Row>
    </Column>
  ) : groups.length ? (
    <Column fillWidth gap="4">
      {groups.map(({ group, workouts }) => (
        <Accordion key={group} size="s" open={searching || open.includes(group)}
          onOpenChange={(on) => setOpen((all) => (on ? [...all, group] : all.filter((x) => x !== group)))}
          contentProps={{ paddingX: "0", gap: "8" }}
          title={(
            <Row gap="8" vertical="center">
              {w.groups[group]}
              <Text textVariant="label-default-s" onBackground="neutral-medium" data-tabular>{workouts.length}</Text>
            </Row>
          )}>
          {workouts.map((x) => <PickWorkout key={x.id} workout={x} on={b.s.picked === x.id} onPick={() => onPick(x)} />)}
        </Accordion>
      ))}
    </Column>
  ) : (
    <Column fillWidth gap="12" paddingX="8">
      <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{w.none}</Text>
      {!typing && <Row><Button size="s" variant="secondary" href={localePath(lang, "/coach/library")}>{w.build}</Button></Row>}
    </Column>
  );

  if (!typed)
    return (
      <Column fillWidth gap="12">
        {b.workouts.length > 0 && (
          <Input id="day-workout-search" type="search" size="xs" placeholder={w.find} aria-label={w.find} value={query} onValueChange={setOwn}
            prefix={<Icon name="search" size="xs" />} />
        )}
        {list}
      </Column>
    );

  const problem = typing?.problem;
  const t = c.typing;
  return (
    <Column fill minHeight={0}>
      <Column fillWidth gap="4" paddingX="20" paddingTop="16" paddingBottom="12">
        <Row fillWidth vertical="center" horizontal="between" gap="8">
          <Heading as="h2" textVariant="heading-strong-m">{w.title}</Heading>
          <IconButton icon="close" variant="tertiary" size="m" aria-label={w.close} tooltip={w.close} onClick={onClose} />
        </Row>
        <Row fillWidth gap="8" vertical="center" horizontal="between">
          <Text textVariant="body-default-s" onBackground="neutral-medium" aria-live="polite" wrap="pretty">
            {picked ? fill(c.board.picked, { name: picked.name }) : docked ? c.board.hint : w.tap}
          </Text>
          {picked && <Button size="s" variant="tertiary" onClick={() => b.pick(null)}>{c.board.cancelPick}</Button>}
        </Row>
      </Column>
      <Column flex={1} minHeight={0} fillWidth overflowY="auto" paddingX="12" paddingY="4">{list}</Column>
      {/* The workout is made only from the button, or with Enter when nothing in the library matches. */}
      <Column as="form" fillWidth gap="8" padding="12" onSubmit={(e) => { e.preventDefault(); typing?.send(query); }}>
        <Live>
          {problem?.kind === "unclear" && <Note icon="help">{problem.question} {t.unclear}</Note>}
          {problem && problem.kind !== "unclear" && <Note icon="info">{t[problem.kind]}</Note>}
        </Live>
        <Textarea id="workout-box" size="xs" lines={{ min: 1, max: 5 }} resize="none" maxLength={MAX_TEXT} focusRing readOnly={typing?.busy}
          placeholder={typing ? w.findOrType : w.find} aria-label={typing ? w.findOrType : w.find} value={query} onValueChange={typed.setQuery}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (!groups.length) typing?.send(query);
          }} />
        {typing && searching && (
          <Button type="submit" fillWidth variant={groups.length ? "secondary" : "primary"} prefixIcon="plus" loading={typing.busy} disabled={typing.busy}>
            {typing.busy ? t.sending : w.make}
          </Button>
        )}
      </Column>
    </Column>
  );
}
