"use client";

import { Button, Column, IconButton, Input, Row, Text, Textarea } from "@once-ui-system/core";
import { useRef, useState } from "react";
import { fill } from "../../i18n";
import { lengthText, targetText } from "../../lib/coaching/describe";
import { editList, emptyStep, newKey, readForm, toForm, type FieldName, type ItemForm, type ListEdit, type StepForm } from "../../lib/coaching/fields";
import type { SavedWorkout } from "../../lib/coaching/library";
import { LIMITS, type Item, type Workout } from "../../lib/coaching/workout";
import { createWorkout, saveWorkout } from "./api";
import { Live } from "./Live";
import { Note } from "./Note";
import { StepEditor } from "./StepEditor";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

type Top = "name" | "notes" | "tags" | "items";

/** Build or change a workout by hand. `workout` null starts an empty one. */
export function WorkoutEditor({ workout, onSaved, onClose, onDirty, onNewer }: {
  workout: SavedWorkout | null;
  /** `before` is the version it replaced, or null for a new workout or a copy. */
  onSaved: (saved: SavedWorkout, before: SavedWorkout | null) => void;
  onClose: () => void;
  onDirty: (dirty: boolean) => void;
  /** Someone else saved this workout meanwhile. */
  onNewer: (current: SavedWorkout) => void;
}) {
  const { c, words, total } = useWords();
  const e = c.editor;
  const [base, setBase] = useState(workout);
  const [head, setHead] = useState({ name: workout?.name ?? "", notes: workout?.notes ?? "", tags: workout?.tags.join(", ") ?? "" });
  const [form, setForm] = useState<ItemForm[]>(() => (workout ? toForm(workout.items, words.decimal) : [emptyStep()]));
  const [preview, setPreview] = useState<Item[]>(() => readForm(form).items ?? []);
  const [open, setOpen] = useState<string | null>(() => (workout ? null : form[0].key));
  const [errors, setErrors] = useState<Record<string, FieldName[]>>({});
  const [topErrors, setTopErrors] = useState<Top[]>([]);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [newer, setNewer] = useState<SavedWorkout | null>(null);
  const request = useRef({ body: "", id: "" });
  const addStep = useRef<HTMLDivElement>(null);

  const read = (nextHead: typeof head, nextForm: ItemForm[]) => {
    const tags = [...new Set(nextHead.tags.split(",").map((s) => s.trim()).filter(Boolean))];
    const { items, errors: wrong } = readForm(nextForm);
    const top: Top[] = [];
    if (!nextHead.name.trim() || nextHead.name.trim().length > LIMITS.name) top.push("name");
    if (nextHead.notes.trim().length > LIMITS.notes) top.push("notes");
    if (tags.length > LIMITS.tags || tags.some((s) => s.length > LIMITS.tag)) top.push("tags");
    if (!nextForm.length) top.push("items");
    const result: Workout | null = items && !top.length ? { name: nextHead.name.trim(), notes: nextHead.notes.trim(), tags, items } : null;
    return { items, wrong, top, result };
  };

  function update(nextHead: typeof head, nextForm: ItemForm[]) {
    // What is being saved is what stays on screen until the answer comes.
    if (busy) return;
    setHead(nextHead);
    setForm(nextForm);
    onDirty(true);
    const now = read(nextHead, nextForm);
    if (now.items) setPreview(now.items);
    if (checked) { setErrors(now.wrong); setTopErrors(now.top); }
  }
  const items = (next: ItemForm[]) => update(head, next);
  const change = (key: string, part: Partial<StepForm>) =>
    items(form.map((i) =>
      i.type === "repeat" ? { ...i, steps: i.steps.map((s) => (s.key === key ? { ...s, ...part } : s)) } : i.key === key ? { ...i, ...part } : i));
  const edit = (key: string, how: ListEdit) => {
    items(editList(form, key, how));
    // Keep the keyboard where the coach was working.
    requestAnimationFrame(() => {
      if (how === "remove") addStep.current?.querySelector("button")?.focus();
      else if (how === "up" || how === "down") {
        const button = (dir: string) => document.getElementById(`${key}-${dir}`);
        const same = button(how);
        (same && same.style.visibility !== "hidden" ? same : button(how === "up" ? "down" : "up"))?.focus();
      }
    });
  };
  const add = (step: StepForm, into?: string) => {
    items(into ? form.map((i) => (i.type === "repeat" && i.key === into ? { ...i, steps: [...i.steps, step] } : i)) : [...form, step]);
    setOpen(step.key);
  };
  const addRepeat = () => {
    const steps = [{ ...emptyStep("run"), value: "3" }, { ...emptyStep("recovery"), value: "2" }];
    items([...form, { type: "repeat", key: newKey(), times: 4, steps }]);
    setOpen(steps[0].key);
  };

  async function save(asCopy = false) {
    if (busy) return;
    const { result, wrong, top } = read(head, form);
    setChecked(true);
    setErrors(wrong);
    setTopErrors(top);
    if (!result) {
      const first = Object.keys(wrong)[0];
      if (first) setOpen(first);
      return;
    }
    const body = asCopy ? { ...result, name: fill(e.copyName, { name: result.name }).slice(0, LIMITS.name) } : result;
    setBusy(true);
    setFailed(false);
    let reply;
    if (base && !asCopy) reply = await saveWorkout(base.id, body, base.version);
    else {
      // One id per content: trying again can't save it twice, and a later edit is never mistaken for the first try.
      const text = JSON.stringify(body);
      if (request.current.body !== text) request.current = { body: text, id: crypto.randomUUID() };
      reply = await createWorkout(body, request.current.id);
    }
    setBusy(false);
    if (reply.status === 200 && reply.data.workout) onSaved(reply.data.workout, asCopy ? null : base);
    else if (reply.status === 409 && reply.data.workout) { setNewer(reply.data.workout); onNewer(reply.data.workout); }
    else setFailed(true);
  }

  function loadNewer(w: SavedWorkout) {
    const next = toForm(w.items, words.decimal);
    setBase(w);
    setHead({ name: w.name, notes: w.notes, tags: w.tags.join(", ") });
    setForm(next);
    setPreview(w.items);
    setErrors({});
    setTopErrors([]);
    setOpen(null);
    setNewer(null);
    onDirty(false);
  }

  const tools = (key: string, at: number, count: number) => (
    <Row gap="4">
      <IconButton type="button" size="s" variant="tertiary" id={`${key}-up`} icon="chevronUp" aria-label={e.moveUp} style={{ visibility: at === 0 ? "hidden" : undefined }} onClick={() => edit(key, "up")} />
      <IconButton type="button" size="s" variant="tertiary" id={`${key}-down`} icon="chevronDown" aria-label={e.moveDown} style={{ visibility: at === count - 1 ? "hidden" : undefined }} onClick={() => edit(key, "down")} />
      <IconButton type="button" size="s" variant="tertiary" icon="copy" aria-label={e.duplicate} onClick={() => edit(key, "duplicate")} />
      <IconButton type="button" size="s" variant="tertiary" icon="trash" aria-label={e.removeStep} onClick={() => edit(key, "remove")} />
    </Row>
  );

  const stepRow = (s: StepForm, at: number, count: number) => {
    const isOpen = open === s.key;
    const { items: one } = readForm([s]);
    const step = one?.[0].type === "step" ? one[0] : null;
    const name = step ? `${words.kind[s.kind]}, ${lengthText(step, words)}` : words.kind[s.kind];
    return (
      <Column as="li" key={s.key} fillWidth gap="12" background={isOpen ? "page" : "transparent"} radius="m" padding="12">
        <Row fillWidth horizontal="between" vertical="center" gap="8">
          <Row as="button" type="button" flex={1} minWidth="0" minHeight="40" vertical="center" aria-expanded={isOpen} aria-label={isOpen ? e.closeStep : fill(e.openStep, { step: name })}
            onClick={() => setOpen(isOpen ? null : s.key)} cursor="interactive">
            <Column gap="4">
              <Text textVariant="body-strong-m" data-tabular>{name}</Text>
              {!isOpen && step && <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>{targetText(step, words) || e.noTarget}</Text>}
              {!isOpen && errors[s.key] && <Text textVariant="body-default-s" onBackground="danger-medium">{e.errors.fix}</Text>}
            </Column>
          </Row>
          {tools(s.key, at, count)}
        </Row>
        {isOpen && <StepEditor step={s} wrong={errors[s.key] ?? []} onChange={(part) => change(s.key, part)} />}
      </Column>
    );
  };

  const bad = (name: Top) => topErrors.includes(name);
  const anyWrong = checked && (topErrors.length > 0 || Object.keys(errors).length > 0);
  return (
    <Column as="form" fillWidth gap="20" noValidate onSubmit={(ev) => { ev.preventDefault(); save(); }}>
      <Row fillWidth horizontal="between" vertical="center" gap="16" wrap>
        <Text textVariant="heading-strong-l" data-tabular>{preview.length ? total(preview) : e.newTitle}</Text>
        <Row gap="8">
          <Button type="button" variant="tertiary" disabled={busy} onClick={onClose}>{e.cancel}</Button>
          <Button type="submit" loading={busy} disabled={busy}>{e.save}</Button>
        </Row>
      </Row>
      <Live>
        {anyWrong && <Text textVariant="body-default-m" onBackground="danger-medium">{bad("items") ? e.errors.items : e.errors.fix}</Text>}
        {failed && <Note icon="refresh">{e.failed}</Note>}
        {newer && (
          <Column fillWidth background="neutral-alpha-weak" radius="m" padding="16" gap="12">
            <Column gap="4">
              <Text textVariant="heading-strong-s">{e.newerTitle}</Text>
              <Text textVariant="body-default-m" onBackground="neutral-medium">{e.newerText}</Text>
            </Column>
            <Row gap="8" wrap>
              <Button type="button" size="s" disabled={busy} onClick={() => save(true)}>{e.saveCopy}</Button>
              <Button type="button" size="s" variant="secondary" disabled={busy} onClick={() => loadNewer(newer)}>{e.loadNewer}</Button>
            </Row>
          </Column>
        )}
      </Live>
      {preview.length > 0 && <WorkoutBars items={preview} size="l" />}
      <Column fillWidth gap="8">
        <Input id="workout-name" size="s" label={e.name} value={head.name} onValueChange={(name) => update({ ...head, name }, form)}
          error={bad("name")} errorMessage={bad("name") ? e.errors.name : undefined} />
        <Input id="workout-tags" size="s" label={e.tags} value={head.tags} onValueChange={(tags) => update({ ...head, tags }, form)}
          error={bad("tags")} errorMessage={bad("tags") ? e.errors.tags : undefined} />
        <Textarea id="workout-notes" label={e.notes} lines={{ min: 1, max: 8 }} resize="none" value={head.notes} onValueChange={(notes) => update({ ...head, notes }, form)}
          error={bad("notes")} errorMessage={bad("notes") ? e.errors.notes : undefined} />
      </Column>
      <Column as="ol" fillWidth gap="8" margin="0" padding="0">
        {form.map((i, at) => i.type === "step" ? stepRow(i, at, form.length) : (
          <Column as="li" key={i.key} fillWidth gap="4" background="neutral-alpha-weak" radius="l" padding="8">
            <Row fillWidth horizontal="between" vertical="center" gap="8" wrap>
              <Row gap="4" vertical="center">
                <IconButton type="button" size="s" variant="tertiary" icon="minus" aria-label={e.fewer} disabled={i.times <= LIMITS.times[0]}
                  onClick={() => items(form.map((x) => (x.key === i.key ? { ...i, times: i.times - 1 } : x)))} />
                <Text textVariant="label-strong-m" data-tabular aria-live="polite">{fill(c.times, { n: i.times })}</Text>
                <IconButton type="button" size="s" variant="tertiary" icon="plus" aria-label={e.more} disabled={i.times >= LIMITS.times[1]}
                  onClick={() => items(form.map((x) => (x.key === i.key ? { ...i, times: i.times + 1 } : x)))} />
              </Row>
              {tools(i.key, at, form.length)}
            </Row>
            <Column as="ol" fillWidth gap="4" margin="0" padding="0">{i.steps.map((s, k) => stepRow(s, k, i.steps.length))}</Column>
            <Row><Button type="button" size="s" variant="tertiary" prefixIcon="plus" disabled={i.steps.length >= LIMITS.repeatSteps} onClick={() => add(emptyStep(), i.key)}>{e.step}</Button></Row>
          </Column>
        ))}
      </Column>
      <Row ref={addStep} gap="8" wrap>
        <Button type="button" size="s" variant="secondary" prefixIcon="plus" disabled={form.length >= LIMITS.items} onClick={() => add(emptyStep())}>{e.step}</Button>
        <Button type="button" size="s" variant="secondary" prefixIcon="plus" disabled={form.length >= LIMITS.items} onClick={addRepeat}>{e.repeat}</Button>
      </Row>
    </Column>
  );
}
