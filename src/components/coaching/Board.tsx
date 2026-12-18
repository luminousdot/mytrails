"use client";

import { Button, Column, Dialog, Feedback, Heading, Input, Row, SegmentedControl, Text, Textarea } from "@once-ui-system/core";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { fill } from "../../i18n";
import { board, startBoard } from "../../lib/coaching/board";
import { addDays, cleanNote, mondayOf, monthGrid, type Note, type Planned, type Race } from "../../lib/coaching/days";
import type { SavedWorkout } from "../../lib/coaching/library";
import { loadPlan, placeNote, placeRest, placeWorkout, publishPlanned, removePlanned, restorePlanned, movePlanned, type Reply } from "./api";
import { BoardList } from "./BoardList";
import { BoardMonth } from "./BoardMonth";
import { BoardPanel, PickList, PlannedDetail } from "./BoardPanel";
import { byOrder, dayText, type BoardApi } from "./boardKit";
import "./board.css";
import { useWords } from "./useWords";

type Notice = { tone: "success" | "danger" | "warning" | "info"; text: string; action?: { label: string; run: () => void } };
type Menu = { day: string; view: "menu" | "workout" | "note" };
type One = Reply<{ planned: Planned; error: string }>;

/** Which days a load covers: the month around a day, plus the two weeks a phone shows from it. */
function rangeOf(day: string) {
  const grid = monthGrid(day);
  const last = addDays(mondayOf(day), 13);
  return { from: grid.from < mondayOf(day) ? grid.from : mondayOf(day), to: grid.to > last ? grid.to : last };
}

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const on = () => setNarrow(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** One runner's plan, from the coach's side. Only what the server confirmed is shown as saved. */
export function Board({ athleteId, name, today, plan, races, workouts }: {
  athleteId: string; name: string; today: string; plan: Planned[]; races: Race[]; workouts: SavedWorkout[];
}) {
  const { lang, c } = useWords();
  const w = c.board;
  const [s, dispatch] = useReducer(board, undefined, () => startBoard(today, plan));
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [confirm, setConfirm] = useState<Planned | null>(null);
  const [ended, setEnded] = useState(false);
  const narrow = useNarrow();
  const loaded = useRef(new Set([JSON.stringify(rangeOf(today))]));
  const latest = useRef(s);
  latest.current = s;

  // In flight right now. A ref, so a second click before the next render still sees the first.
  const inFlight = useRef(new Set<string>());
  const busy = useCallback((k: string, on: boolean) => {
    if (on) inFlight.current.add(k); else inFlight.current.delete(k);
    setPending(new Set(inFlight.current));
  }, []);

  const reload = useCallback(async (from: string, to: string) => {
    const r = await loadPlan(athleteId, from, to);
    if (r.status === 404) return setEnded(true);
    if (r.status !== 200 || !r.data.plan) return setNotice({ tone: "danger", text: w.loadFailed, action: { label: w.retry, run: () => reload(from, to) } });
    dispatch({ type: "loaded", from, to, plan: r.data.plan });
  }, [athleteId, w.loadFailed, w.retry]);
  const reloadShown = useCallback(() => {
    const { from, to } = rangeOf(latest.current.focus);
    return reload(from, to);
  }, [reload]);

  // Load the days the coach moves to, once each; and catch up when coming back to this tab.
  const range = rangeOf(s.focus);
  useEffect(() => {
    const k = JSON.stringify(range);
    if (loaded.current.has(k)) return;
    loaded.current.add(k);
    reload(range.from, range.to);
  }, [range.from, range.to]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") reloadShown(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [reloadShown]);

  /** What every save does with the server's answer. Returns the confirmed item, if any. */
  const settle = useCallback(async (r: One, retry: () => void): Promise<Planned | null> => {
    if (r.status === 200 && r.data.planned) {
      dispatch({ type: "put", planned: r.data.planned });
      return r.data.planned;
    }
    if (r.status === 409 && r.data.planned) {
      dispatch({ type: "put", planned: r.data.planned });
      setNotice({ tone: "warning", text: w.stale });
      return null;
    }
    if (r.status === 404) {
      await reloadShown();
      return null;
    }
    setNotice({ tone: "danger", text: r.status === 0 ? w.dropped : w.failed, action: { label: w.retry, run: retry } });
    return null;
  }, [reloadShown, w.stale, w.dropped, w.failed, w.retry]);

  const canPlan = useCallback((day: string) => day >= s.today, [s.today]);

  /** Places on a day. The request id stays the same on a retry, so a retry can't place it twice. */
  const send = useCallback(async (k: string, request: () => Promise<One>, done?: (p: Planned) => void) => {
    if (inFlight.current.has(k)) return;
    busy(k, true);
    setNotice(null);
    const r = await request();
    busy(k, false);
    const p = await settle(r, () => send(k, request, done));
    if (p) done?.(p);
  }, [busy, settle]);

  const workoutName = (id: string) => workouts.find((x) => x.id === id)?.name ?? "";
  const longDay = (day: string) => dayText(day, lang, { weekday: "long", day: "numeric", month: "long" });

  const api: BoardApi = {
    s, races, workouts, pending, canPlan,
    pick: (id) => dispatch({ type: "pick", workoutId: id }),
    open: (id) => dispatch({ type: "open", id }),
    focus: (day) => dispatch({ type: "focus", day }),
    // After the click that asked for it, or the dialog would take that same click as one outside it and close.
    openDay: (day) => setTimeout(() => setMenu({ day, view: "menu" }), 0),
    place: (day, workoutId) => {
      const requestId = crypto.randomUUID();
      send(`day:${day}`, () => placeWorkout(athleteId, day, workoutId, requestId), () => {
        dispatch({ type: "pick", workoutId: null });
        setMenu(null);
        setNotice({ tone: "success", text: fill(w.placed, { name: workoutName(workoutId), day: longDay(day) }) });
      });
    },
    move: (p, day) => send(p.id, () => movePlanned(athleteId, p.id, day, p.version)),
    remove: (p) => (p.status === "published" && p.kind !== "rest" ? setConfirm(p) : removeNow(p)),
    publish: (items) => publishNow(items),
  };

  async function removeNow(p: Planned) {
    setConfirm(null);
    if (inFlight.current.has(p.id)) return;
    busy(p.id, true);
    setNotice(null);
    const r = await removePlanned(athleteId, p.id, p.version);
    busy(p.id, false);
    if (r.status === 200) {
      dispatch({ type: "removed", id: p.id });
      const label = p.kind === "workout" ? p.workout?.name : p.kind === "note" ? p.note?.title : w.rest;
      setNotice({ tone: "info", text: fill(w.removed, { name: label ?? "" }), action: { label: w.undo, run: () => undo(p) } });
      return;
    }
    await settle(r as One, () => removeNow(p));
  }

  async function undo(p: Planned) {
    setNotice(null);
    const r = await restorePlanned(athleteId, p.id);
    await settle(r as One, () => undo(p));
  }

  async function publishNow(items: Planned[]) {
    const ids = items.map((p) => p.id);
    if (ids.some((id) => inFlight.current.has(id))) return;
    ids.forEach((id) => busy(id, true));
    setNotice(null);
    const r = await publishPlanned(athleteId, items.map((p) => ({ id: p.id, version: p.version })));
    ids.forEach((id) => busy(id, false));
    if (r.status === 200 && r.data.published) {
      r.data.published.forEach((p) => dispatch({ type: "put", planned: p }));
      if (r.data.published.length < items.length) {
        await reloadShown();
        return setNotice({ tone: "warning", text: w.skipped });
      }
      return setNotice({ tone: "success", text: fill(w.publishedN, { n: r.data.published.length }) });
    }
    if (r.status === 404) return reloadShown();
    setNotice({ tone: "danger", text: r.status === 0 ? w.dropped : w.failed, action: { label: w.retry, run: () => publishNow(items) } });
  }

  const open = s.open ? s.plan.find((p) => p.id === s.open) ?? null : null;
  const dayEntries = useMemo(() => (menu ? s.plan.filter((p) => p.day === menu.day).sort(byOrder) : []), [menu, s.plan]);

  if (ended)
    return (
      <Column fillWidth gap="12" paddingY="40" horizontal="center" align="center">
        <Heading as="h1" textVariant="heading-strong-l">{w.ended.title}</Heading>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{w.ended.text}</Text>
      </Column>
    );

  return (
    <Column fillWidth gap="24">
      <Heading as="h1" textVariant="heading-strong-l">{fill(w.athletePlan, { name })}</Heading>
      <div aria-live="polite">
        {notice && (
          <Feedback tone={notice.tone} description={notice.text} showCloseButton onClose={() => setNotice(null)}>
            {notice.action && <Row paddingTop="8"><Button size="s" variant="secondary" onClick={notice.action.run}>{notice.action.label}</Button></Row>}
          </Feedback>
        )}
      </div>
      <Row className="board-wide" fillWidth gap="24" vertical="start">
        <Column gap="8" style={{ flex: "0 0 240px", minWidth: 0 }}><BoardPanel b={api} /></Column>
        <BoardMonth b={api} />
      </Row>
      <Column className="board-narrow" fillWidth><BoardList b={api} /></Column>

      <Dialog open={!!open && narrow} onClose={() => api.open(null)} title={w.workout} closeLabel={w.close}>
        {open && <PlannedDetail b={api} planned={open} onBack={() => api.open(null)} backLabel={w.close} />}
      </Dialog>

      <Dialog open={!!menu} onClose={() => setMenu(null)} title={menu ? fill(w.dayMenu, { day: longDay(menu.day) }) : ""} closeLabel={w.close}>
        {menu && (
          <DayMenu b={api} menu={menu} entries={dayEntries} setMenu={setMenu}
            onRest={() => { const requestId = crypto.randomUUID(); send(`day:${menu.day}`, () => placeRest(athleteId, menu.day, requestId), () => setMenu(null)); }}
            onNote={(note) => { const requestId = crypto.randomUUID(); send(`day:${menu.day}`, () => placeNote(athleteId, menu.day, note, requestId), () => setMenu(null)); }}
            onOpen={(id) => { setMenu(null); api.open(id); }} />
        )}
      </Dialog>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={w.removePublishedTitle} closeLabel={w.close}
        footer={<Row gap="8" horizontal="end" fillWidth>
          <Button variant="secondary" onClick={() => setConfirm(null)}>{w.keep}</Button>
          <Button onClick={() => confirm && removeNow(confirm)}>{w.removeConfirm}</Button>
        </Row>}>
        <Text textVariant="body-default-m" wrap="pretty">
          {confirm && fill(w.removePublished, { name: (confirm.kind === "workout" ? confirm.workout?.name : confirm.note?.title) ?? "" })}
        </Text>
      </Dialog>
    </Column>
  );
}

/** The menu a day opens: what to add, what is there, and publishing the day. */
function DayMenu({ b, menu, entries, setMenu, onRest, onNote, onOpen }: {
  b: BoardApi; menu: Menu; entries: Planned[]; setMenu: (m: Menu | null) => void;
  onRest: () => void; onNote: (n: Note) => void; onOpen: (id: string) => void;
}) {
  const { c } = useWords();
  const w = c.board;
  const day = menu.day;
  const can = b.canPlan(day);
  const saving = b.pending.has(`day:${day}`);
  const drafts = entries.filter((p) => p.status === "draft" && !(p.kind === "note" && p.note?.private));
  const hasRest = entries.some((p) => p.kind === "rest");

  if (menu.view === "workout")
    return <PickList b={b} onPick={(x) => b.place(day, x.id)} />;
  if (menu.view === "note") return <NoteForm saving={saving} onSave={onNote} onBack={() => setMenu({ day, view: "menu" })} />;

  return (
    <Column fillWidth gap="20">
      {can ? (
        <Row gap="8" wrap>
          <Button prefixIcon="plus" disabled={saving} onClick={() => (b.s.picked ? b.place(day, b.s.picked) : setMenu({ day, view: "workout" }))}>{w.workout}</Button>
          <Button variant="secondary" disabled={saving || hasRest} loading={saving} onClick={onRest}>{w.rest}</Button>
          <Button variant="secondary" disabled={saving} onClick={() => setMenu({ day, view: "note" })}>{w.note}</Button>
        </Row>
      ) : <Text textVariant="body-default-m" onBackground="neutral-medium">{w.past}</Text>}
      {entries.length > 0 && (
        <Column fillWidth gap="8">
          <Text as="h3" textVariant="label-strong-m">{w.onThisDay}</Text>
          {entries.map((p) => (
            <Button key={p.id} variant="tertiary" fillWidth horizontal="start" onClick={() => onOpen(p.id)}>
              {p.kind === "workout" ? p.workout?.name : p.kind === "note" ? p.note?.title : w.rest}
            </Button>
          ))}
        </Column>
      )}
      {drafts.length > 0 && (
        <Row><Button variant="secondary" onClick={() => { setMenu(null); b.publish(drafts); }}>{fill(w.publishDay, { n: drafts.length })}</Button></Row>
      )}
    </Column>
  );
}

function NoteForm({ saving, onSave, onBack }: { saving: boolean; onSave: (n: Note) => void; onBack: () => void }) {
  const { c } = useWords();
  const w = c.board;
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [who, setWho] = useState<"shared" | "private">("shared");
  const [asked, setAsked] = useState(false);
  const note = cleanNote({ title, text, private: who === "private" });
  return (
    <Column fillWidth gap="16">
      <Input id="note-title" label={w.noteTitle} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)}
        error={asked && !note} errorMessage={asked && !note ? w.noteError : undefined} />
      <Textarea id="note-text" label={w.noteText} lines={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <Column gap="8">
        <Text as="span" id="note-who" textVariant="label-strong-m">{w.noteWho}</Text>
        <SegmentedControl semantics="radio" aria-labelledby="note-who" value={who} onValueChange={(v) => setWho(v as "shared" | "private")}
          buttons={[{ value: "shared", label: w.noteShared }, { value: "private", label: w.notePrivate, prefixIcon: "lock" }]} />
      </Column>
      <Row gap="8">
        <Button loading={saving} disabled={saving} onClick={() => (note ? onSave(note) : setAsked(true))}>{saving ? w.saving : w.noteSave}</Button>
        <Button variant="tertiary" onClick={onBack}>{c.join.back}</Button>
      </Row>
    </Column>
  );
}
