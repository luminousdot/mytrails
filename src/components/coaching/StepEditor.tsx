"use client";

import { Checkbox, Column, Grid, Input, Row, Select } from "@once-ui-system/core";
import type { FieldName, StepForm } from "../../lib/coaching/fields";
import { STEP_KINDS, TERRAINS, type StepKind, type Terrain } from "../../lib/coaching/workout";
import { useWords } from "./useWords";

/** What the amount field starts at when the coach picks another way to measure. */
const START: Record<StepForm["by"], string> = { time: "10", lap: "4", distance: "1", climb: "100" };

/** The fields of one open step. */
export function StepEditor({ step, wrong, onChange }: { step: StepForm; wrong: FieldName[]; onChange: (change: Partial<StepForm>) => void }) {
  const { c } = useWords();
  const e = c.editor;
  const terrain: Record<Terrain, string> = { any: e.anyTerrain, flat: e.flat, up: e.up, down: e.down };
  const by: Record<StepForm["by"], string> = { time: e.byTime, distance: e.byDistance, climb: e.byClimb, lap: e.byLap };
  const amount = {
    time: { label: e.time, error: e.errors.time }, lap: { label: e.estimate, error: e.errors.time },
    distance: { label: e.distance, error: e.errors.distance }, climb: { label: e.climb, error: e.errors.climb },
  }[step.by];
  const field = (name: FieldName, label: string, error: string) => (
    <Input id={`${step.key}-${name}`} size="s" label={label} value={step[name]} onValueChange={(v) => onChange({ [name]: v })}
      error={wrong.includes(name)} errorMessage={wrong.includes(name) ? error : undefined} />
  );
  return (
    <Column fillWidth gap="8">
      <Grid fillWidth gap="8" columns={step.by === "distance" || step.by === "climb" ? "4" : "3"} s={{ columns: "2" }}>
        <Select id={`${step.key}-kind`} size="s" label={e.kind} value={step.kind} onValueChange={(v) => onChange({ kind: v as StepKind })}
          options={STEP_KINDS.map((k) => ({ value: k, label: c.words.kind[k] }))} />
        <Select id={`${step.key}-by`} size="s" label={e.by} value={step.by}
          onValueChange={(v) => v !== step.by && onChange({ by: v as StepForm["by"], value: START[v as StepForm["by"]], est: "", approx: false })}
          options={(["time", "distance", "climb", "lap"] as const).map((k) => ({ value: k, label: by[k] }))} />
        {field("value", amount.label, amount.error)}
        {(step.by === "distance" || step.by === "climb") && field("est", e.estimate, e.errors.time)}
      </Grid>
      <Grid fillWidth gap="8" columns="4" s={{ columns: "2" }}>
        {field("rpe", e.rpe, e.errors.rpe)}
        {field("pace", e.pace, e.errors.pace)}
        {field("hr", e.hr, e.errors.hr)}
        <Select id={`${step.key}-terrain`} size="s" label={e.terrain} value={step.terrain} onValueChange={(v) => onChange({ terrain: v as Terrain })}
          options={TERRAINS.map((k) => ({ value: k, label: terrain[k] }))} />
      </Grid>
      {field("note", e.note, e.errors.note)}
      <Row gap="24" wrap>
        {step.by === "time" && <Checkbox id={`${step.key}-approx`} label={e.approx} checked={step.approx} onCheckedChange={(approx) => onChange({ approx })} />}
        {/[-–—→]/.test(step.rpe) && <Checkbox id={`${step.key}-build`} label={e.build} checked={step.build} onCheckedChange={(build) => onChange({ build })} />}
      </Row>
    </Column>
  );
}
