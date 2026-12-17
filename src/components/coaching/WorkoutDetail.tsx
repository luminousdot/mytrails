"use client";

import { Column, Heading, Row, Tag, Text } from "@once-ui-system/core";
import { fill } from "../../i18n";
import { lengthText, targetText } from "../../lib/coaching/describe";
import type { Step, Workout } from "../../lib/coaching/workout";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

function StepLine({ step }: { step: Step }) {
  const { words } = useWords();
  const target = targetText(step, words);
  return (
    <Row as="li" fillWidth gap="12" vertical="baseline" paddingY="4">
      <Column width="104px" minWidth="104px"><Text textVariant="body-default-m" onBackground="neutral-medium">{words.kind[step.kind]}</Text></Column>
      <Column flex={1} gap="4">
        <Row gap="12" vertical="baseline" s={{ direction: "column", gap: "2" }}>
          <Row minWidth="104px"><Text textVariant="body-strong-m" data-tabular>{lengthText(step, words)}</Text></Row>
          {target && <Text textVariant="body-default-m" onBackground="neutral-medium" data-tabular>{target}</Text>}
        </Row>
        {step.note && <Text textVariant="body-default-s" onBackground="neutral-medium" style={{ overflowWrap: "anywhere" }}>{step.note}</Text>}
      </Column>
    </Row>
  );
}

/** A workout in full: its shape, then every step. */
export function WorkoutDetail({ workout }: { workout: Workout }) {
  const { c, total, climb } = useWords();
  const up = climb(workout.items);
  return (
    <Column fillWidth gap="20">
      <Row fillWidth horizontal="between" gap="16" vertical="start">
        <Column gap="8">
          <Heading as="h2" textVariant="heading-strong-l" style={{ overflowWrap: "anywhere" }}>{workout.name}</Heading>
          {workout.tags.length > 0 && <Row gap="4" wrap>{workout.tags.map((tag) => <Tag key={tag} tone="neutral" size="s">{tag}</Tag>)}</Row>}
        </Column>
        <Column horizontal="end">
          <Text textVariant="heading-strong-l" align="right" data-tabular>{total(workout.items)}</Text>
          {up && <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>{up}</Text>}
        </Column>
      </Row>
      <WorkoutBars items={workout.items} size="l" />
      {workout.notes && <Text textVariant="body-default-m" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{workout.notes}</Text>}
      <Column as="ol" fillWidth gap="4" margin="0" padding="0">
        {workout.items.map((item, i) => item.type === "step" ? <StepLine key={i} step={item} /> : (
          <Column as="li" key={i} fillWidth background="neutral-alpha-weak" radius="m" paddingX="12" paddingY="8" marginY="4">
            <Text textVariant="label-strong-m" onBackground="brand-medium">{fill(c.times, { n: item.times })}</Text>
            <Column as="ol" fillWidth margin="0" padding="0">{item.steps.map((s, k) => <StepLine key={k} step={s} />)}</Column>
          </Column>
        ))}
      </Column>
    </Column>
  );
}
