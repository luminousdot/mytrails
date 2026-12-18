"use client";

import { Card, Column, Row, Tag, Text } from "@once-ui-system/core";
import { fill } from "../../i18n";
import { intlLocale } from "../../i18n/config";
import type { SavedWorkout } from "../../lib/coaching/library";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

/** One workout in the library list. */
export function WorkoutCard({ workout, isNew, selected, onOpen }: { workout: SavedWorkout; isNew?: boolean; selected?: boolean; onOpen: () => void }) {
  const { lang, c, line, total } = useWords();
  const used = workout.lastUsedAt
    ? fill(c.library.used, { date: new Intl.DateTimeFormat(intlLocale[lang], { day: "numeric", month: "short" }).format(new Date(workout.lastUsedAt)) })
    : c.library.neverUsed;
  return (
    <Card onClick={onOpen} selected={selected} aria-pressed={!!selected} fillWidth direction="column" radius="l" padding="16" gap="12"
      background={selected ? "brand-alpha-weak" : "transparent"}>
      <Column fillWidth gap="4">
        <Row fillWidth horizontal="between" gap="12" vertical="start">
          <Row gap="8" vertical="center" wrap>
            <Text textVariant="heading-strong-s" style={{ overflowWrap: "anywhere" }}>{workout.name}</Text>
            {isNew && <Tag tone="brand" size="s">{c.library.isNew}</Tag>}
          </Row>
          <Text textVariant="label-strong-m" align="right" data-tabular>{total(workout.items)}</Text>
        </Row>
        <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>{line(workout.items)}</Text>
      </Column>
      <WorkoutBars items={workout.items} />
      <Text textVariant="body-default-s" onBackground="neutral-medium">{[used, ...workout.tags].join(" · ")}</Text>
    </Card>
  );
}
