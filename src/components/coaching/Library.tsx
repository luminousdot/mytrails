"use client";

import { Button, Column, Dialog, EmptyState, Heading, Icon, Input, Row, Text, ToggleButton, useSidebar } from "@once-ui-system/core";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { fill } from "../../i18n";
import { matches } from "../../lib/coaching/describe";
import { desk, startDesk, type Action, type View } from "../../lib/coaching/desk";
import type { SavedWorkout } from "../../lib/coaching/library";
import { deleteWorkout, restoreWorkout, saveWorkout } from "./api";
import { useSidePanel } from "./CoachShell";
import { ChangeWorkout } from "./ChangeWorkout";
import { Live } from "./Live";
import { Note } from "./Note";
import { TypeWorkout } from "./TypeWorkout";
import { useTyping } from "./useTyping";
import { useWords } from "./useWords";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutDetail } from "./WorkoutDetail";
import { WorkoutEditor, type Store } from "./WorkoutEditor";
import { createWorkout } from "./api";

/** The library saves to itself; a clash is solved by saving a copy. */
const libraryStore: Store<SavedWorkout> = {
  copy: true,
  async save(w, base, requestId) {
    const r = base ? await saveWorkout(base.id, w, base.version) : await createWorkout(w, requestId);
    return { status: r.status, saved: r.status === 200 ? r.data.workout : undefined, newer: r.status === 409 ? r.data.workout : undefined };
  },
};

/** The coach's library: the list on the left, and typing, the open workout or the editor beside it. */
/** `canType`: the server can turn typed text into a workout (it has a model key). */
export function Library({ saved, canType }: { saved: SavedWorkout[]; canType: boolean }) {
  const { c } = useWords();
  const [state, dispatch] = useReducer(desk, saved, startDesk);
  const { workouts, view, text, dirty, deleted } = state;
  const typing = useTyping({ onSaved: (r, sent) => { dispatch({ type: "typed", sent, ...r }); clearSearch(); } });
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const editors = useRef(0);
  const sidePanel = useSidePanel();
  const { collapsed } = useSidebar();

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const tags = useMemo(() => {
    const count = new Map<string, number>();
    for (const w of workouts) for (const name of w.tags) count.set(name, (count.get(name) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  }, [workouts]);
  const activeTag = tag && tags.some(([name]) => name === tag) ? tag : null;
  const shown = workouts.filter((w) => matches(w, query) && (!activeTag || w.tags.includes(activeTag)));
  const current = view.mode === "type" ? null : (workouts.find((w) => w.id === view.id) ?? null);
  const earlier = current ? state.earlier[current.id]?.at(-1) : undefined;

  const clearSearch = () => { setQuery(""); setTag(null); };

  /** Changes the panel, after asking when the editor holds unsaved changes. */
  function go(next: View) {
    const move = () => {
      dispatch({ type: "go", view: next });
      // On phones the panel is above the list, so bring it into view.
      requestAnimationFrame(() => {
        if (panel.current && panel.current.getBoundingClientRect().top < 0) panel.current.scrollIntoView({ block: "start" });
      });
    };
    if (dirty) setLeaving(() => move);
    else move();
  }
  const edit = (id: string | null) => go({ mode: "edit", id, key: ++editors.current });

  const newer = (workout: SavedWorkout) => dispatch({ type: "outside", workout });

  /** Runs one request at a time. `work` gives what happened, or null when it failed. */
  async function run(work: () => Promise<Action | null>) {
    if (busy) return;
    setBusy(true);
    dispatch((await work()) ?? { type: "failed" });
    setBusy(false);
  }

  const remove = (workout: SavedWorkout, done: Action) => run(async () => {
    const { status, data } = await deleteWorkout(workout.id, workout.version);
    if (status === 409 && data.workout) return { type: "outside", workout: data.workout };
    return status === 200 ? done : null;
  });

  const restore = (workout: SavedWorkout) => run(async () =>
    (await restoreWorkout(workout.id)).status === 200 ? { type: "restored", workout } : null);

  const undoChange = (workout: SavedWorkout, before: SavedWorkout) => run(async () => {
    const { status, data } = await saveWorkout(workout.id, before, workout.version);
    if (!data.workout) return null;
    if (status === 409) return { type: "outside", workout: data.workout };
    return status === 200 ? { type: "undone", workout: data.workout } : null;
  });

  function noticeRow() {
    if (view.mode === "type") {
      return deleted && (
        <Note icon="trash" action={<Button size="s" variant="secondary" disabled={busy} onClick={() => restore(deleted)}>{c.notice.undo}</Button>}>
          {fill(c.notice.deleted, { name: deleted.name })}
        </Note>
      );
    }
    if (!current || view.mode !== "open") return null;
    const notice = state.notices[current.id];
    if (notice?.kind === "newer") return <Note icon="info">{c.notice.newer}</Note>;
    const undo = earlier
      ? { label: notice ? c.notice.undo : c.notice.previous, run: () => undoChange(current, earlier) }
      : notice?.kind === "created"
        ? { label: c.notice.undo, run: () => remove(current, { type: "undoneCreate", workout: current, text: notice.text }) } : null;
    if (!notice && !undo) return null;
    return (
      <Column fillWidth gap="8">
        <Row fillWidth horizontal="between" vertical="center" gap="12" wrap>
          <Row gap="8" vertical="center">
            {notice && <><Icon name="checkCircle" size="s" onBackground="brand-medium" /><Text textVariant="label-default-m">{c.notice[notice.kind]}</Text></>}
          </Row>
          {undo && <Button size="s" variant="tertiary" prefixIcon="undo" disabled={busy} onClick={undo.run}>{undo.label}</Button>}
        </Row>
        {notice?.warnings.map((w) => <Note key={w} icon="info">{c.warnings[w]}</Note>)}
        {!!notice?.assumptions.length && <Text textVariant="body-default-m" onBackground="neutral-medium">{notice.assumptions.join(" ")}</Text>}
      </Column>
    );
  }

  return (
    <>
      {sidePanel && createPortal((
        <>
          <Heading as="h2" textVariant="label-strong-m">{c.title}</Heading>
          {workouts.length > 0 && (
            <Input id="panel-library-search" type="search" size="s" placeholder={c.library.search} aria-label={c.library.search}
              prefix={<Icon name="search" size="s" onBackground="neutral-medium" />} value={query} onValueChange={setQuery} />
          )}
          <Column role="group" aria-label={c.library.tags} fillWidth gap="2">
            {([[null, workouts.length], ...tags] as [string | null, number][]).map(([name, count]) => (
              <ToggleButton key={name ?? ""} fillWidth horizontal="start" selected={activeTag === name} aria-pressed={activeTag === name} onClick={() => setTag(name)}>
                <Row fillWidth horizontal="between" vertical="center" gap="12">
                  <Text textVariant="label-default-s" truncate>{name ?? c.library.all}</Text>
                  <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>{count}</Text>
                </Row>
              </ToggleButton>
            ))}
          </Column>
        </>
      ), sidePanel)}
      <Heading as="h1" textVariant="display-strong-s">{c.title}</Heading>
      <Row fillWidth gap="24" vertical="start" m={{ direction: "column-reverse" }}>
        <Column flex={5} fillWidth gap="16">
          {workouts.length === 0 ? (
            <EmptyState title={c.library.emptyTitle} description={c.library.emptyText} paddingY="40" />
          ) : (
            <>
              {/* The side panel has these where it shows. */}
              <Column hide={!collapsed} m={{ hide: false }} fillWidth gap="16">
              <Input id="library-search" type="search" size="s" label={c.library.search} prefix={<Icon name="search" size="s" />} value={query} onValueChange={setQuery} />
              {tags.length > 1 && (
                <Row role="group" aria-label={c.library.tags} gap="4" wrap>
                  {tags.map(([name]) => (
                    <Button key={name} size="s" variant={activeTag === name ? "primary" : "subtle"} aria-pressed={activeTag === name}
                      onClick={() => setTag(activeTag === name ? null : name)}>{name}</Button>
                  ))}
                </Row>
              )}
              </Column>
              {shown.length === 0 ? (
                <EmptyState title={c.library.noneTitle} description={c.library.noneText} paddingY="40"
                  action={<Button variant="secondary" onClick={clearSearch}>{c.library.clear}</Button>} />
              ) : (
                <Column as="ul" fillWidth gap="4" margin="0" padding="0">
                  {shown.map((w) => (
                    <Column as="li" key={w.id} fillWidth>
                      <WorkoutCard workout={w} isNew={state.fresh.includes(w.id)} selected={w.id === current?.id} onOpen={() => go({ mode: "open", id: w.id })} />
                    </Column>
                  ))}
                </Column>
              )}
            </>
          )}
        </Column>
        <Column ref={panel} flex={7} fillWidth background="surface" radius="l" padding="24" gap="24" className="coach-panel" style={{ scrollMarginTop: "4.5rem" }} s={{ padding: "16" }}>
          <Live>
            {state.failed && <Note icon="refresh">{c.notice.failed}</Note>}
            {noticeRow()}
          </Live>
          {view.mode === "edit" ? (
            <WorkoutEditor key={view.key} workout={current} store={libraryStore} onNewer={newer} onDirty={(value) => dispatch({ type: "dirty", dirty: value })}
              onClose={() => go(current ? { mode: "open", id: current.id } : { mode: "type" })}
              onSaved={(after, before) => {
                dispatch({ type: "edited", key: view.key, before, after });
                if (!before) clearSearch();
              }} />
          ) : current ? (
            <>
              <WorkoutDetail workout={current} />
              {canType && <ChangeWorkout key={current.id} workout={current} onBusy={setBusy} onNewer={newer}
                onSaved={(r) => dispatch({ type: "changed", before: current, after: r.workout, assumptions: r.assumptions, warnings: r.warnings })} />}
              <Row gap="8" wrap>
                <Button variant="secondary" prefixIcon="edit" disabled={busy} onClick={() => edit(current.id)}>{c.edit}</Button>
                <Button variant="secondary" prefixIcon="plus" onClick={() => go({ mode: "type" })}>{c.add}</Button>
                <Button variant="tertiary" prefixIcon="trash" disabled={busy} onClick={() => remove(current, { type: "deleted", workout: current })}>{c.remove}</Button>
              </Row>
            </>
          ) : (
            <TypeWorkout off={!canType} typing={typing} text={text} onText={(value) => dispatch({ type: "text", text: value })} onManual={() => edit(null)} />
          )}
        </Column>
      </Row>
      <Dialog open={!!leaving} onClose={() => setLeaving(null)} title={c.editor.leaveTitle} closeLabel={c.editor.close} description={c.editor.leaveText}
        footer={<>
          <Button variant="secondary" onClick={() => { const move = leaving; setLeaving(null); move?.(); }}>{c.editor.leave}</Button>
          <Button onClick={() => setLeaving(null)}>{c.editor.stay}</Button>
        </>} />
    </>
  );
}
