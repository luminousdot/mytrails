"use client";

import { Button, Checkbox, Column, Dialog, Feedback, Icon, Row, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill } from "../../i18n";
import { cleanRace, type Race, type RaceInput } from "../../lib/coaching/days";
import { removeRace, saveRace } from "./api";
import { dayText } from "./boardKit";
import { RacePicker } from "./RacePicker";
import { useWords } from "./useWords";

type Editing = { id: string | null; race: RaceInput | null; main: boolean };

/**
 * A runner's races, any number, one of them main. `athleteId` null is the runner's
 * own side. `startDay` opens straight on a new race for that day.
 */
export function RaceDialog({ open, onClose, athleteId, runner, races, onChange, startDay, intro }: {
  open: boolean; onClose: () => void; athleteId: string | null; runner: string; intro?: string;
  races: (Race & { unlisted?: boolean })[]; onChange: (races: Race[]) => void; startDay?: string | null;
}) {
  const { lang, c } = useWords();
  const r = c.races;
  const fresh = (day = ""): Editing => ({ id: null, race: day ? { raceId: null, name: "", day, km: 0, climb: null, note: "" } : null, main: races.length === 0 });
  const [editing, setEditing] = useState<Editing | null>(startDay ? fresh(startDay) : null);
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const close = () => { setEditing(null); setProblem(null); setDone(null); setAsked(false); onClose(); };

  async function save() {
    if (!editing) return;
    setAsked(true);
    const clean = editing.race && cleanRace(editing.race);
    if (!clean) return;
    setBusy(true);
    setProblem(null);
    const reply = await saveRace(athleteId, { ...clean, main: editing.main }, editing.id ?? undefined);
    setBusy(false);
    if (reply.status !== 200 || !reply.data.race) return setProblem(r.failed);
    const saved = reply.data.race;
    // One main race: marking this one main unmarks the others, as the server did.
    const rest = races.filter((x) => x.id !== saved.id).map((x) => (saved.main ? { ...x, main: false } : x));
    onChange([...rest, saved].sort((a, b) => a.day.localeCompare(b.day)));
    setEditing(null);
    setAsked(false);
    setDone(r.saved);
  }

  async function remove(id: string) {
    setBusy(true);
    setProblem(null);
    const reply = await removeRace(athleteId, id);
    setBusy(false);
    if (reply.status !== 200 && reply.status !== 404) return setProblem(r.failed);
    onChange(races.filter((x) => x.id !== id));
    setDone(r.removed);
  }

  return (
    <Dialog open={open} onClose={close} title={r.title} closeLabel={r.close}>
      <Column fillWidth gap="16">
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{intro ?? fill(r.text, { runner })}</Text>
        <div aria-live="polite">
          {problem && <Feedback tone="danger" description={problem} />}
          {done && !problem && <Feedback tone="success" description={done} />}
        </div>
        {editing ? (
          <Column fillWidth gap="16">
            <RacePicker key={editing.id ?? "new"} none={r.pick} value={editing.race} onChange={(race) => setEditing({ ...editing, race })}
              error={asked && !(editing.race && cleanRace(editing.race)) ? c.racePicker.error : undefined} />
            <Checkbox id="race-main" checked={editing.main} onCheckedChange={(main) => setEditing({ ...editing, main })} label={r.makeMain} />
            <Row gap="8">
              <Button loading={busy} disabled={busy} onClick={save}>{r.save}</Button>
              <Button variant="tertiary" disabled={busy} onClick={() => { setEditing(null); setAsked(false); }}>{r.cancel}</Button>
            </Row>
          </Column>
        ) : (
          <Column fillWidth gap="8">
            {!races.length && <Text textVariant="body-default-m" onBackground="neutral-medium">{r.empty}</Text>}
            {races.map((x) => (
              <Row key={x.id} fillWidth gap="12" padding="12" radius="l" background="neutral-alpha-weak" vertical="start">
                <Icon name="trophy" size="s" onBackground={x.main ? "brand-strong" : "neutral-medium"} />
                <Column fillWidth minWidth="0" gap="2">
                  <Text textVariant={x.main ? "label-strong-m" : "label-default-m"}>{x.name}</Text>
                  <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>
                    {[dayText(x.day, lang, { day: "numeric", month: "long", year: "numeric" }), x.climb
                      ? fill(c.racePicker.kmClimb, { km: Number(x.km).toLocaleString(lang), climb: x.climb.toLocaleString(lang) })
                      : fill(c.racePicker.kmOnly, { km: Number(x.km).toLocaleString(lang) }), x.main ? r.main : ""].filter(Boolean).join(" · ")}
                  </Text>
                  {x.note && <Text textVariant="body-default-s" onBackground="neutral-medium">{x.note}</Text>}
                  {x.unlisted && <Text textVariant="body-default-s" onBackground="neutral-medium">{r.unlisted}</Text>}
                  <Row gap="4" paddingTop="4">
                  <Button size="s" variant="tertiary" disabled={busy}
                    onClick={() => { setDone(null); setEditing({ id: x.id, race: { raceId: x.raceId, name: x.name, day: x.day, km: Number(x.km), climb: x.climb, note: x.note }, main: x.main }); }}>{r.edit}</Button>
                  <Button size="s" variant="tertiary" disabled={busy} onClick={() => remove(x.id)}>{r.remove}</Button>
                  </Row>
                </Column>
              </Row>
            ))}
            <Row paddingTop="8"><Button prefixIcon="plus" variant="secondary" onClick={() => { setDone(null); setEditing(fresh()); }}>{r.add}</Button></Row>
          </Column>
        )}
      </Column>
    </Dialog>
  );
}
