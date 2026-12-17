"use client";

import { Button, Column, Dialog, EmptyState, Heading, Icon, Input, Row, Text } from "@once-ui-system/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { fill } from "../../i18n";
import { matches } from "../../lib/coaching/describe";
import type { SavedWorkout } from "../../lib/coaching/library";
import type { Warning, Workout } from "../../lib/coaching/workout";
import { deleteWorkout, saveWorkout, type Typed } from "./api";
import { ChangeWorkout } from "./ChangeWorkout";
import { Live } from "./Live";
import { Note } from "./Note";
import { TypeWorkout } from "./TypeWorkout";
import { useWords } from "./useWords";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutDetail } from "./WorkoutDetail";
import { WorkoutEditor } from "./WorkoutEditor";

type View = { mode: "type" } | { mode: "open"; id: string } | { mode: "edit"; id: string | null };
/** What the coach should know about a save: what was assumed, what didn't fit, and the text to give back on undo. */
type Saved = { assumptions: string[]; warnings: Warning[]; text?: string };
type Notice =
  | ({ kind: "created" | "changed"; id: string } & Saved)
  | { kind: "newer"; id: string }
  | { kind: "deleted"; workout: SavedWorkout }
  | { kind: "failed" };

const newestFirst = (list: SavedWorkout[]) => [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** The coach's library: the list on the left, and typing, the open workout or the editor beside it. */
export function Library({ saved }: { saved: SavedWorkout[] }) {
  const { c } = useWords();
  const [workouts, setWorkouts] = useState(saved);
  const [view, setView] = useState<View>({ mode: "type" });
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  /** Earlier versions of each workout, for going back until the page is left. */
  const [earlier, setEarlier] = useState<Record<string, Workout[]>>({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const tags = useMemo(() => {
    const count = new Map<string, number>();
    for (const w of workouts) for (const name of w.tags) count.set(name, (count.get(name) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([name]) => name);
  }, [workouts]);
  const activeTag = tag && tags.includes(tag) ? tag : null;
  const shown = workouts.filter((w) => matches(w, query) && (!activeTag || w.tags.includes(activeTag)));
  const current = view.mode === "type" ? null : (workouts.find((w) => w.id === view.id) ?? null);
  const history = current ? (earlier[current.id] ?? []) : [];

  const put = (w: SavedWorkout) => setWorkouts((list) => newestFirst([w, ...list.filter((x) => x.id !== w.id)]));
  const keep = (w: SavedWorkout) => setEarlier((all) => ({ ...all, [w.id]: [...(all[w.id] ?? []), w] }));
  const clearSearch = () => { setQuery(""); setTag(null); };

  /** Changes the panel, after asking when the editor holds unsaved changes. */
  function go(next: View) {
    const move = () => {
      setDirty(false);
      setView(next);
      // On phones the panel is above the list, so bring it into view.
      requestAnimationFrame(() => {
        if (panel.current && panel.current.getBoundingClientRect().top < 0) panel.current.scrollIntoView({ block: "start" });
      });
    };
    if (dirty) setLeaving(() => move);
    else move();
  }

  function added(w: SavedWorkout, extra: Partial<Saved> = {}) {
    put(w);
    setFresh((ids) => [...ids, w.id]);
    clearSearch();
    setNotice({ kind: "created", id: w.id, assumptions: [], warnings: [], ...extra });
  }

  function typed({ workout, assumptions, warnings }: Typed, typedText: string) {
    added(workout, { assumptions, warnings, text: typedText });
    setText("");
    // If the coach has moved on meanwhile, leave them where they are.
    setView((v) => (v.mode === "type" ? { mode: "open", id: workout.id } : v));
  }

  function changed(before: SavedWorkout, after: SavedWorkout, extra: Partial<Saved> = {}) {
    keep(before);
    put(after);
    setNotice({ kind: "changed", id: after.id, assumptions: extra.assumptions ?? [], warnings: extra.warnings ?? [] });
  }

  function newer(w: SavedWorkout) {
    put(w);
    setNotice({ kind: "newer", id: w.id });
  }

  /** Runs one request at a time; anything but success shows the same short note. */
  async function run(work: () => Promise<boolean>) {
    if (busy) return;
    setBusy(true);
    if (!(await work())) setNotice({ kind: "failed" });
    setBusy(false);
  }

  const remove = (w: SavedWorkout) => run(async () => {
    const { status } = await deleteWorkout(w.id, true);
    if (status !== 200) return false;
    setWorkouts((list) => list.filter((x) => x.id !== w.id));
    setNotice({ kind: "deleted", workout: w });
    setView({ mode: "type" });
    return true;
  });

  const restore = (w: SavedWorkout) => run(async () => {
    const { status } = await deleteWorkout(w.id, false);
    if (status !== 200) return false;
    put(w);
    setNotice(null);
    setView({ mode: "open", id: w.id });
    return true;
  });

  const undoCreate = (id: string, typedText?: string) => run(async () => {
    const { status } = await deleteWorkout(id, true);
    if (status !== 200) return false;
    setWorkouts((list) => list.filter((x) => x.id !== id));
    setNotice(null);
    if (typedText) setText(typedText);
    setView({ mode: "type" });
    return true;
  });

  const undoChange = (w: SavedWorkout) => run(async () => {
    const before = history.at(-1);
    if (!before) return true;
    const { status, data } = await saveWorkout(w.id, before, w.version);
    if (status === 409 && data.workout) { newer(data.workout); return true; }
    if (status !== 200 || !data.workout) return false;
    put(data.workout);
    setEarlier((all) => ({ ...all, [w.id]: (all[w.id] ?? []).slice(0, -1) }));
    setNotice(null);
    return true;
  });

  function noticeRow() {
    if (notice?.kind === "failed") return <Note icon="refresh">{c.notice.failed}</Note>;
    if (notice?.kind === "deleted") {
      const { workout } = notice;
      return view.mode === "type" && (
        <Note icon="trash" action={<Button size="s" variant="secondary" disabled={busy} onClick={() => restore(workout)}>{c.notice.undo}</Button>}>
          {fill(c.notice.deleted, { name: workout.name })}
        </Note>
      );
    }
    if (!current || view.mode !== "open") return null;
    const mine = notice && notice.id === current.id ? notice : null;
    if (mine?.kind === "newer") return <Note icon="info">{c.notice.newer}</Note>;
    const undo = history.length
      ? { label: mine ? c.notice.undo : c.notice.previous, run: () => undoChange(current) }
      : mine?.kind === "created" ? { label: c.notice.undo, run: () => undoCreate(current.id, mine.text) } : null;
    if (!mine && !undo) return null;
    return (
      <Column fillWidth gap="8">
        <Row fillWidth horizontal="between" vertical="center" gap="12" wrap>
          <Row gap="8" vertical="center">
            {mine && <><Icon name="checkCircle" size="s" onBackground="brand-medium" /><Text textVariant="label-default-m">{c.notice[mine.kind]}</Text></>}
          </Row>
          {undo && <Button size="s" variant="tertiary" prefixIcon="undo" disabled={busy} onClick={undo.run}>{undo.label}</Button>}
        </Row>
        {mine?.warnings.map((w) => <Note key={w} icon="info">{c.warnings[w]}</Note>)}
        {!!mine?.assumptions.length && <Text textVariant="body-default-m" onBackground="neutral-medium">{mine.assumptions.join(" ")}</Text>}
      </Column>
    );
  }

  return (
    <>
      <Heading as="h1" textVariant="display-strong-s">{c.title}</Heading>
      <Row fillWidth gap="24" vertical="start" m={{ direction: "column-reverse" }}>
        <Column flex={5} fillWidth gap="16">
          {workouts.length === 0 ? (
            <EmptyState title={c.library.emptyTitle} description={c.library.emptyText} paddingY="40" />
          ) : (
            <>
              <Input id="library-search" type="search" size="s" label={c.library.search} prefix={<Icon name="search" size="s" />} value={query} onValueChange={setQuery} />
              {tags.length > 1 && (
                <Row role="group" aria-label={c.library.tags} gap="4" wrap>
                  {tags.map((name) => (
                    <Button key={name} size="s" variant={activeTag === name ? "primary" : "subtle"} aria-pressed={activeTag === name}
                      onClick={() => setTag(activeTag === name ? null : name)}>{name}</Button>
                  ))}
                </Row>
              )}
              {shown.length === 0 ? (
                <EmptyState title={c.library.noneTitle} description={c.library.noneText} paddingY="40"
                  action={<Button variant="secondary" onClick={clearSearch}>{c.library.clear}</Button>} />
              ) : (
                <Column as="ul" fillWidth gap="4" margin="0" padding="0">
                  {shown.map((w) => (
                    <Column as="li" key={w.id} fillWidth>
                      <WorkoutCard workout={w} isNew={fresh.includes(w.id)} selected={w.id === current?.id} onOpen={() => go({ mode: "open", id: w.id })} />
                    </Column>
                  ))}
                </Column>
              )}
            </>
          )}
        </Column>
        <Column ref={panel} flex={7} fillWidth background="surface" radius="l" padding="24" gap="24" className="coach-panel" style={{ scrollMarginTop: "4.5rem" }} s={{ padding: "16" }}>
          <Live>{noticeRow()}</Live>
          {view.mode === "edit" ? (
            <WorkoutEditor key={view.id ?? "new"} workout={current} onDirty={setDirty} onNewer={put}
              onClose={() => go(current ? { mode: "open", id: current.id } : { mode: "type" })}
              onSaved={(w) => {
                if (current && current.id === w.id) changed(current, w);
                else added(w);
                setDirty(false);
                setView({ mode: "open", id: w.id });
              }} />
          ) : current ? (
            <>
              <WorkoutDetail workout={current} />
              <ChangeWorkout key={current.id} workout={current} onBusy={setBusy} onNewer={newer}
                onSaved={(r) => changed(current, r.workout, r)} />
              <Row gap="8" wrap>
                <Button variant="secondary" prefixIcon="edit" disabled={busy} onClick={() => go({ mode: "edit", id: current.id })}>{c.edit}</Button>
                <Button variant="secondary" prefixIcon="plus" onClick={() => go({ mode: "type" })}>{c.add}</Button>
                <Button variant="tertiary" prefixIcon="trash" disabled={busy} onClick={() => remove(current)}>{c.remove}</Button>
              </Row>
            </>
          ) : (
            <TypeWorkout text={text} onText={setText} onSaved={typed} onManual={() => go({ mode: "edit", id: null })} />
          )}
        </Column>
      </Row>
      <Dialog open={!!leaving} onClose={() => setLeaving(null)} title={c.editor.leaveTitle} description={c.editor.leaveText}
        footer={<>
          <Button variant="secondary" onClick={() => { const move = leaving; setLeaving(null); move?.(); }}>{c.editor.leave}</Button>
          <Button onClick={() => setLeaving(null)}>{c.editor.stay}</Button>
        </>} />
    </>
  );
}
