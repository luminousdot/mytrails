"use client";

import { Column, Grid, Icon, Row, Text } from "@once-ui-system/core";
import { fill } from "../../i18n";
import type { FeedRun, Outcome } from "../../lib/coaching/report";
import { clock } from "../../lib/coaching/workout";
import { Pill } from "./Pill";
import { useWords } from "./useWords";

export function OutcomePill({ outcome }: { outcome: Outcome }) {
  const { c } = useWords();
  return <Pill size="s" tone={outcome === "done" ? "brand" : "neutral"} prefixIcon={outcome === "done" ? "check" : undefined}>{c.feed.outcome[outcome]}</Pill>;
}

/** What the runner reported: numbers, then how it felt. What they didn't say is left out. */
export function RunResult({ run }: { run: FeedRun }) {
  const { lang, c } = useWords();
  const f = c.feed;
  const { result } = run;
  if (!result) return null;
  const number = (n: number) => n.toLocaleString(lang === "sr" ? "sr-Latn-RS" : "en-GB");
  const { seconds, km, climb, heart, feeling, carbs, stomach } = result;
  const planned = run.plannedSeconds ? `${f.planned} ${clock(run.plannedSeconds)}` : undefined;
  const figures = [
    seconds !== null && <Figure key="time" label={f.time} value={clock(seconds)} hint={planned} />,
    km !== null && <Figure key="km" label={f.distance} value={`${number(km)} km`} hint={seconds !== null ? `${clock(Math.round(seconds / km))} /km` : undefined} />,
    climb !== null && <Figure key="climb" label={f.climb} value={`${number(climb)} m`} />,
    heart !== null && <Figure key="heart" label={f.heart} value={number(heart)} />,
  ].filter(Boolean);
  return (
    <Column fillWidth gap="16">
      {figures.length > 0 && <Grid columns={figures.length > 2 ? "4" : "2"} gap="12" s={{ columns: "2" }}>{figures}</Grid>}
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

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Column gap="2">
      <Text textVariant="label-default-s" onBackground="neutral-medium">{label}</Text>
      <Text textVariant="heading-strong-m" data-tabular>{value}</Text>
      {hint && <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>{hint}</Text>}
    </Column>
  );
}
