"use client";

import { Button, Column, Grid, Icon, Row, Table, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill } from "../../i18n";
import type { FeedRun, Lap, Outcome } from "../../lib/coaching/report";
import { clock } from "../../lib/coaching/workout";
import { Pill } from "./Pill";
import { useWords } from "./useWords";

export function OutcomePill({ outcome }: { outcome: Outcome }) {
  const { c } = useWords();
  return <Pill size="s" tone={outcome === "done" ? "brand" : "neutral"} prefixIcon={outcome === "done" ? "check" : undefined}>{c.feed.outcome[outcome]}</Pill>;
}

/** What the runner reported: numbers, then how it felt. What they didn't say is left out. */
export function RunResult({ run }: { run: FeedRun }) {
  const { c } = useWords();
  const f = c.feed;
  const { result } = run;
  if (!result) return null;
  const { feeling, carbs, stomach } = result;
  return (
    <Column fillWidth gap="16">
      <RunFigures of={result} planned={run.plannedSeconds ? `${f.planned} ${clock(run.plannedSeconds)}` : undefined} />
      <Row gap="8" wrap>
        <Pill size="m">{`${f.effort} ${result.effort}/10`}</Pill>
        {feeling !== null && <Pill size="m">{f.feeling[feeling - 1]}</Pill>}
        {run.pain === "" && <Pill size="m">{f.noPain}</Pill>}
        {carbs !== null && <Pill size="m">{fill(f.carbs, { n: carbs })}</Pill>}
        {stomach !== null && <Pill size="m">{stomach ? f.stomach : f.stomachFine}</Pill>}
      </Row>
      {run.pain && (
        <Row gap="8" vertical="start">
          <Icon name="warning" size="s" onBackground="brand-medium" />
          <Text textVariant="body-default-m" wrap="pretty" style={{ overflowWrap: "anywhere" }}><strong>{f.pain}:</strong> {run.pain}</Text>
        </Row>
      )}
    </Column>
  );
}

type Measured = { seconds: number | null; km: number | null; climb: number | null; heart: number | null; laps: Lap[] | null };

/** Time, distance, climb and heart rate, and the laps to open. What wasn't measured is left out. */
export function RunFigures({ of: { seconds, km, climb, heart, laps }, planned }: { of: Measured; planned?: string }) {
  const { lang, c } = useWords();
  const f = c.feed;
  const [open, setOpen] = useState(false);
  const number = (n: number) => n.toLocaleString(lang === "sr" ? "sr-Latn-RS" : "en-GB");
  const pace = (s: number, k: number) => clock(Math.round(s / k));
  const figures = [
    seconds !== null && <Figure key="time" label={f.time} value={clock(seconds)} hint={planned} />,
    km !== null && <Figure key="km" label={f.distance} value={`${number(km)} km`} hint={seconds !== null ? `${pace(seconds, km)} /km` : undefined} />,
    climb !== null && <Figure key="climb" label={f.climb} value={`${number(climb)} m`} />,
    heart !== null && <Figure key="heart" label={f.heart} value={number(heart)} />,
  ].filter(Boolean);
  if (!figures.length) return null;
  return (
    <Column fillWidth gap="12">
      <Grid fillWidth columns={figures.length > 2 ? "4" : "2"} gap="12" s={{ columns: "2" }}>{figures}</Grid>
      {laps && (
        <Row>
          <Button size="s" variant="tertiary" aria-expanded={open} suffixIcon={open ? "chevronUp" : "chevronDown"} onClick={() => setOpen(!open)}>
            {fill(f.laps, { n: laps.length })}
          </Button>
        </Row>
      )}
      {laps && open && (
        <Table fillWidth border="transparent" rows={laps.map((l, i) => ({ ...l, id: i + 1 }))} columns={[
          { key: "id", header: f.lap },
          { key: "seconds", header: f.time, align: "right", cell: (l) => <span data-tabular>{clock(l.seconds)}</span> },
          { key: "km", header: "km", align: "right", cell: (l) => <span data-tabular>{l.km === null ? "" : number(l.km)}</span> },
          { key: "pace", header: f.pace, align: "right", cell: (l) => <span data-tabular>{l.km ? pace(l.seconds, l.km) : ""}</span> },
          ...(laps.some((l) => l.climb) ? [{ key: "climb", header: "D+", align: "right" as const, cell: (l: Lap) => <span data-tabular>{l.climb === null ? "" : number(l.climb)}</span> }] : []),
          ...(laps.some((l) => l.heart) ? [{ key: "heart", header: f.pulse, align: "right" as const, cell: (l: Lap) => <span data-tabular>{l.heart ?? ""}</span> }] : []),
        ]} />
      )}
    </Column>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Column gap="2">
      <Text textVariant="label-default-s" onBackground="neutral-medium">{label}</Text>
      <Text textVariant="heading-strong-m" data-tabular>{value}</Text>
      {hint && <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>{hint}</Text>}
    </Column>
  );
}
