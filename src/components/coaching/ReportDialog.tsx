"use client";

import { Button, Column, Dialog, Feedback, Grid, Input, Row, SegmentedControl, Text, Textarea, ToggleButton } from "@once-ui-system/core";
import { useState, type ComponentProps } from "react";
import { fill } from "../../i18n";
import type { Planned } from "../../lib/coaching/days";
import { asksFuel, cleanReport, MAX_NAME, MAX_NOTE, MAX_PAIN, OUTCOMES, reportOf, type FeedRun, type Feeling, type FromFile, type Outcome } from "../../lib/coaching/report";
import type { RunFile } from "../../lib/coaching/runFile";
import { removeReport, saveReport } from "./api";
import { dayText } from "./boardKit";
import { FilePick } from "./FilePick";
import { RunFigures } from "./RunResult";
import { useWords } from "./useWords";

type YesNo = "" | "no" | "yes";
type Problem = "failed" | "dropped" | "gone" | "signedOut";
const FIELD = { name: "report-name", effort: "report-effort-1", where: "report-where", time: "report-hours", km: "report-km", carbs: "report-carbs" };
const TEN = Array.from({ length: 10 }, (_, i) => i + 1);

/** A whole number as typed: null when empty, NaN when it isn't one. */
const whole = (s: string) => (s.trim() === "" ? null : /^\d+$/.test(s.trim()) ? Number(s) : NaN);
const decimal = (s: string) => (s.trim() === "" ? null : /^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.replace(",", ".")) : NaN);

/** What is being reported: a workout or, with none, a run nobody planned. */
export type Reporting = {
  planned: Planned | null;
  run: FeedRun | null;
  /** A run just read from a file, and what it could be. */
  file?: RunFile;
  choices?: { planned: Planned[]; runs: FeedRun[] };
};
type Figures = FromFile & { seconds: number; km: number | null; day: string };

/**
 * The runner says how a workout went, or changes what they said. Only effort is asked
 * for. A click outside doesn't close it, so nothing written is lost by a stray tap.
 */
export function ReportDialog({ planned: first, run, file: picked, choices, coach, onClose, onSaved, onRemoved }: Reporting & {
  coach: string | null; onClose: () => void; onSaved: (run: FeedRun) => void; onRemoved: (run: FeedRun) => void;
}) {
  const { lang, c } = useWords();
  const r = c.report;
  const before = run ? reportOf(run) : null;
  const [planned, setPlanned] = useState(first);
  // Set here so that saving again can't add the run twice.
  const [id] = useState(() => (first ? null : run?.id) ?? crypto.randomUUID());
  const [name, setName] = useState((!planned && run?.workout.name) || r.extraDefault);
  // The watch's figures. They stand in for the typed ones until the runner lets them go.
  const [file, setFile] = useState<Figures | null>(() =>
    picked ?? (before?.start && before.seconds ? { ...before, seconds: before.seconds, day: run!.day } : null));
  const workout = (run && run.plannedId === (planned?.id ?? null) ? run.workout : planned?.workout) ?? { name, notes: "", tags: [], items: [] };
  const day = planned?.day ?? run?.day ?? file!.day;
  const asTyped = (n: number) => n.toLocaleString(lang === "sr" ? "sr-Latn-RS" : "en-GB", { useGrouping: false });
  const [outcome, setOutcome] = useState<Outcome>(picked || !before ? "done" : before.outcome);
  const [effort, setEffort] = useState<number | null>(before?.effort ?? null);
  const [feeling, setFeeling] = useState<Feeling | null>(before?.feeling ?? null);
  const [hurts, setHurts] = useState<YesNo>(before?.pain == null ? "" : before.pain ? "yes" : "no");
  const [where, setWhere] = useState(before?.pain ?? "");
  const [hours, setHours] = useState(before?.seconds ? String(Math.floor(before.seconds / 3600)) : "");
  const [minutes, setMinutes] = useState(before?.seconds ? String(Math.round((before.seconds % 3600) / 60)) : "");
  const [km, setKm] = useState(before?.km ? asTyped(before.km) : "");
  const [carbs, setCarbs] = useState(before?.carbs != null ? String(before.carbs) : "");
  const [stomach, setStomach] = useState<YesNo>(before?.stomach == null ? "" : before.stomach ? "yes" : "no");
  const [note, setNote] = useState(before?.note ?? "");
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState<Problem | { twice: string } | null>(null);

  /** Another workout for the same file. What was said about it before fills only what is still blank here. */
  function choose(to: Planned | null) {
    setPlanned(to);
    if (!to) setOutcome("done");
    setProblem(null);
    const said = to && choices?.runs.find((x) => x.plannedId === to.id);
    if (!said) return;
    const old = reportOf(said);
    setEffort((x) => x ?? old.effort);
    setFeeling((x) => x ?? old.feeling);
    if (hurts === "" && old.pain !== null) { setHurts(old.pain ? "yes" : "no"); setWhere(old.pain); }
    setCarbs((x) => x || (old.carbs === null ? "" : String(old.carbs)));
    setStomach((x) => x || (old.stomach === null ? "" : old.stomach ? "yes" : "no"));
    setNote((x) => x || old.note);
  }

  const ran = outcome !== "missed";
  const fuel = asksFuel(workout.items) || (!planned && !!file && file.seconds > 90 * 60) || before?.carbs != null || before?.stomach != null;
  const [h, m, distance, grams] = [whole(hours), whole(minutes), decimal(km), whole(carbs)];
  const typed = h === null && m === null ? null : (h ?? 0) * 3600 + (m ?? 0) * 60;
  const seconds = file ? file.seconds : typed;
  const wrong = ran ? {
    name: !planned && !name.trim(),
    effort: effort === null,
    where: hurts === "yes" && !where.trim(),
    time: !file && typed !== null && !(typed > 0 && typed <= 72 * 3600),
    km: !file && distance !== null && !(distance >= 0.01 && distance <= 500),
    carbs: grams !== null && !(grams <= 200),
  } : { name: false, effort: false, where: false, time: false, km: false, carbs: false };

  const after = (status: number): Problem => (status === 0 ? "dropped" : status === 404 ? "gone" : status === 401 ? "signedOut" : "failed");

  function typeInstead() {
    if (!file) return;
    setHours(String(Math.floor(file.seconds / 3600)));
    setMinutes(String(Math.round((file.seconds % 3600) / 60)));
    setKm(file.km === null ? "" : asTyped(file.km));
    setFile(null);
  }

  async function save() {
    setAsked(true);
    // Save is at the end of a long form, so go to the first thing to correct.
    const first = (Object.keys(wrong) as (keyof typeof wrong)[]).find((k) => wrong[k]);
    if (first) return document.getElementById(FIELD[first])?.focus();
    const report = cleanReport({
      outcome, effort, feeling, note, seconds, km: file ? file.km : distance, carbs: grams,
      start: file?.start, climb: file?.climb, heart: file?.heart, laps: file?.laps,
      pain: hurts === "" ? null : hurts === "no" ? "" : where, stomach: stomach === "" ? null : stomach === "yes",
    });
    if (!report) return setProblem("failed");
    setBusy("save");
    setProblem(null);
    const reply = await (planned ? saveReport(planned.id, report) : saveReport(id, report, { day, name: name.trim() }));
    setBusy(null);
    if (reply.status === 200 && reply.data.run) return onSaved(reply.data.run);
    setProblem(reply.status === 409 && reply.data.twice ? { twice: reply.data.twice } : after(reply.status));
  }

  async function remove() {
    if (!run) return;
    setBusy("remove");
    setProblem(null);
    const reply = await removeReport(run.plannedId ?? run.id);
    setBusy(null);
    // Already gone, for example removed in another window.
    if (reply.status === 200 || reply.status === 404) return onRemoved(run);
    setProblem(after(reply.status));
  }

  const longDay = (d: string) => dayText(d, lang, { weekday: "long", day: "numeric", month: "long" });

  return (
    <Dialog open onClose={onClose} closeLabel={c.runner.close} closeOnClickaway={false} title={r.title}
      description={`${workout.name} · ${longDay(day)}`}>
      <Column fillWidth gap="24">
        {choices && choices.planned.length > 0 && (
          <Column fillWidth gap="12">
            <Text as="span" id="report-which" textVariant="label-strong-m">{r.which}</Text>
            <Row gap="4" wrap role="group" aria-labelledby="report-which">
              {choices.planned.map((p) => <Choice key={p.id} on={planned?.id === p.id} onClick={() => choose(p)}>{p.workout?.name}</Choice>)}
              <Choice on={!planned} onClick={() => choose(null)}>{r.extra}</Choice>
            </Row>
          </Column>
        )}
        {!planned && <Input id="report-name" label={r.extraName} value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)}
          error={asked && wrong.name} errorMessage={asked && wrong.name ? r.extraNameError : undefined} />}

        {/* A run nobody planned can't be missed. */}
        {planned && <SegmentedControl fillWidth scroll={false} semantics="radio" aria-label={r.title} value={outcome}
          onValueChange={(v) => setOutcome(v as Outcome)} buttons={OUTCOMES.map((o) => ({ value: o, label: c.feed.outcome[o] }))} />}

        {ran && (
          <>
            <Column fillWidth gap="12">
              <Text as="span" id="report-effort" textVariant="label-strong-m">{r.effort}</Text>
              <Grid columns="10" s={{ columns: "5" }} gap="4" role="group" aria-labelledby="report-effort" aria-describedby="report-effort-word">
                {TEN.map((n) => (
                  <Choice key={n} id={`report-effort-${n}`} fillWidth on={effort === n} aria-label={`${n}, ${r.effortWords[n - 1]}`} onClick={() => setEffort(n)}>{n}</Choice>
                ))}
              </Grid>
              <Text id="report-effort-word" textVariant="body-default-s" aria-live="polite" onBackground={asked && wrong.effort ? "danger-medium" : "neutral-medium"}>
                {effort ? r.effortWords[effort - 1] : asked ? r.effortError : r.effortHint}
              </Text>
            </Column>

            <Column fillWidth gap="12">
              <Label id="report-feeling" text={r.feeling} optional={r.optional} />
              <Row gap="4" wrap role="group" aria-labelledby="report-feeling">
                {r.feelings.map((word, i) => (
                  <Choice key={word} on={feeling === i + 1} onClick={() => setFeeling(feeling === i + 1 ? null : ((i + 1) as Feeling))}>{word}</Choice>
                ))}
              </Row>
            </Column>

            <Column fillWidth gap="12">
              <Label id="report-pain" text={r.pain} optional={r.optional} />
              <YesOrNo labelledBy="report-pain" value={hurts} onChange={setHurts} />
              {hurts === "yes" && <Input id="report-where" label={r.where} value={where} maxLength={MAX_PAIN} onChange={(e) => setWhere(e.target.value)}
                error={asked && wrong.where} errorMessage={asked && wrong.where ? r.whereError : undefined} />}
            </Column>

            <Column fillWidth gap="12">
              {file ? (
                <>
                  <Row fillWidth horizontal="between" vertical="center" gap="8">
                    <Text as="span" textVariant="label-strong-m">{r.fromFile}</Text>
                    {planned && <Button size="s" variant="tertiary" onClick={typeInstead}>{r.dropFile}</Button>}
                  </Row>
                  {file.day !== day && <Text textVariant="body-default-s" onBackground="neutral-medium">{fill(r.otherDay, { day: longDay(file.day) })}</Text>}
                  <RunFigures of={file} />
                </>
              ) : (
              <>
              <Label text={r.numbers} optional={r.optional} />
              <Grid columns="3" gap="8">
                <Input id="report-hours" label={r.hours} inputMode="numeric" maxLength={2} value={hours} onChange={(e) => setHours(e.target.value)} error={asked && wrong.time} />
                <Input id="report-minutes" label={r.minutes} inputMode="numeric" maxLength={3} value={minutes} onChange={(e) => setMinutes(e.target.value)} error={asked && wrong.time} />
                <Input id="report-km" label="km" inputMode="decimal" maxLength={6} value={km} onChange={(e) => setKm(e.target.value)} error={asked && wrong.km} />
              </Grid>
              {asked && (wrong.time || wrong.km) && <Text role="alert" textVariant="body-default-s" onBackground="danger-medium">{wrong.time ? r.timeError : r.kmError}</Text>}
              <FilePick size="s" variant="secondary" onRun={(x) => { setFile(x); setProblem(null); }}>{r.useFile}</FilePick>
              </>
              )}
            </Column>

            {fuel && (
              <Column fillWidth gap="12">
                <Label id="report-stomach" text={r.stomach} optional={r.optional} />
                <YesOrNo labelledBy="report-stomach" value={stomach} onChange={setStomach} />
                <Input id="report-carbs" label={r.carbs} inputMode="numeric" maxLength={3} value={carbs} onChange={(e) => setCarbs(e.target.value)}
                  error={asked && wrong.carbs} errorMessage={asked && wrong.carbs ? r.carbsError : undefined} />
              </Column>
            )}
          </>
        )}

        <Textarea id="report-note" label={ran ? r.note : r.missedNote} lines={3} maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)} />

        <Column fillWidth gap="12">
          {coach && <Text textVariant="body-default-s" onBackground="neutral-medium">{fill(r.sees, { coach })}</Text>}
          <div aria-live="polite">{problem && <Feedback tone="danger" description={typeof problem === "string" ? r[problem] : fill(r.twice, { day: longDay(problem.twice) })} />}</div>
          {removing ? (
            <Row gap="8" vertical="center" wrap>
              <Text textVariant="body-default-m">{r.removeAsk}</Text>
              <Button size="m" loading={busy === "remove"} disabled={!!busy} onClick={remove}>{r.removeConfirm}</Button>
              <Button size="m" variant="tertiary" disabled={!!busy} onClick={() => setRemoving(false)}>{r.keep}</Button>
            </Row>
          ) : (
            <Row gap="8" wrap>
              <Button loading={busy === "save"} disabled={!!busy} onClick={save}>{busy === "save" ? r.saving : r.save}</Button>
              {run && !picked && <Button variant="tertiary" disabled={!!busy} onClick={() => setRemoving(true)}>{r.remove}</Button>}
            </Row>
          )}
        </Column>
      </Column>
    </Dialog>
  );
}

/** One of a few answers, with a fill so it reads as a button before it is picked. */
function Choice({ on, style, ...rest }: { on: boolean } & ComponentProps<typeof ToggleButton>) {
  return <ToggleButton {...rest} variant="subtle" tone="brand" selected={on} aria-pressed={on}
    style={{ ...(on ? { background: "var(--brand-solid-strong)", color: "var(--brand-on-solid-strong)" } : { background: "var(--neutral-alpha-weak)" }), ...style }} />;
}

/** Yes, no, or no answer: a second click takes the answer back. */
function YesOrNo({ labelledBy, value, onChange }: { labelledBy: string; value: YesNo; onChange: (v: YesNo) => void }) {
  const { c } = useWords();
  return (
    <Row gap="4" role="group" aria-labelledby={labelledBy}>
      {(["no", "yes"] as const).map((v) => (
        <Choice key={v} on={value === v} style={{ minWidth: "4rem" }} onClick={() => onChange(value === v ? "" : v)}>{c.report[v]}</Choice>
      ))}
    </Row>
  );
}

function Label({ id, text, optional }: { id?: string; text: string; optional: string }) {
  return (
    <Row gap="8" vertical="baseline">
      <Text as="span" id={id} textVariant="label-strong-m">{text}</Text>
      <Text textVariant="body-default-s" onBackground="neutral-medium">{optional}</Text>
    </Row>
  );
}
