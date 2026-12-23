"use client";

import { Button, Column, EmptyState, Heading, Icon, Row, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill, plural } from "../../i18n";
import { daysUntil } from "../../lib/coaching/assistant";
import type { Race } from "../../lib/coaching/days";
import { dayText } from "./boardKit";
import { Pill } from "./Pill";
import { RaceDialog } from "./RaceDialog";
import { useWords } from "./useWords";

type Goal = Race & { unlisted?: boolean };

/** What a runner trains for (`athleteId` null: their own page): the races ahead with a countdown and the goal for each, then the ones behind them. */
export function RaceGoals({ athleteId, runner, races: start, today }: { athleteId: string | null; runner: string; races: Goal[]; today: string }) {
  const { c } = useWords();
  const g = c.goals;
  const router = useRouter();
  const [races, setRaces] = useState(start);
  const [open, setOpen] = useState(false);
  const ahead = races.filter((r) => r.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  const past = races.filter((r) => r.day < today).sort((a, b) => b.day.localeCompare(a.day));
  const change = (
    <Button size="m" variant="secondary" prefixIcon={races.length ? "edit" : "plus"} onClick={() => setOpen(true)}>
      {races.length ? c.athleteProfile.changeRaces : c.races.add}
    </Button>
  );
  return (
    <Column maxWidth="s" gap="24">
      <Row fillWidth horizontal="between" vertical="center" gap="16" wrap>
        <Heading as="h1" textVariant="heading-strong-l">{g.title}</Heading>
        {races.length > 0 && change}
      </Row>
      {ahead.length > 0 ? (
        <Column as="ul" fillWidth gap="12" margin="0" padding="0" style={{ listStyle: "none" }}>
          {ahead.map((r) => <GoalCard key={r.id} race={r} today={today} />)}
        </Column>
      ) : <EmptyState icon="trophy" title={g.emptyTitle} description={athleteId ? fill(g.emptyText, { runner }) : c.runner.goalsEmpty} paddingY="40" action={races.length ? undefined : change} />}
      {past.length > 0 && (
        <Column as="section" aria-labelledby="past-races" fillWidth gap="12">
          <Heading as="h2" id="past-races" textVariant="heading-strong-m">{g.past}</Heading>
          <Column as="ul" fillWidth gap="12" margin="0" padding="0" style={{ listStyle: "none" }}>
            {past.map((r) => <GoalCard key={r.id} race={r} today={today} />)}
          </Column>
        </Column>
      )}
      {/* The side menu names the main race, so it reads again. */}
      <RaceDialog open={open} onClose={() => { setOpen(false); router.refresh(); }} athleteId={athleteId} runner={runner} races={races} onChange={setRaces}
        intro={athleteId ? undefined : c.runner.settings.racesText} />
    </Column>
  );
}

function GoalCard({ race, today }: { race: Goal; today: string }) {
  const { lang, c } = useWords();
  const days = daysUntil(race.day, today);
  const facts = [
    dayText(race.day, lang, { day: "numeric", month: "long", year: "numeric" }),
    race.km ? fill(c.athleteProfile.km, { km: Number(race.km).toLocaleString(lang) }) : "",
    race.climb ? fill(c.words.climb, { n: race.climb }) : "",
  ].filter(Boolean).join(" · ");
  return (
    <Column as="li" fillWidth gap="16" padding="20" radius="l" background={race.main ? "brand-alpha-weak" : "neutral-alpha-weak"} s={{ padding: "16" }}>
      <Row fillWidth gap="16" horizontal="between" vertical="start">
        <Column gap="4" minWidth={0}>
          <Row gap="8" vertical="center" wrap>
            <Text textVariant="heading-strong-m">{race.name}</Text>
            {race.main && <Pill size="s">{c.races.main}</Pill>}
          </Row>
          <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>{facts}</Text>
          {race.unlisted && <Text textVariant="body-default-s" onBackground="neutral-medium">{c.races.unlisted}</Text>}
        </Column>
        {days >= 0 && (
          <Text textVariant="heading-strong-m" align="right" data-tabular style={{ whiteSpace: "nowrap" }}>
            {days ? plural(lang, days, c.athleteProfile.dayCount) : c.assistant.today}
          </Text>
        )}
      </Row>
      {(race.note || days >= 0) && (
        <Row gap="8" vertical="start">
          <Icon name="flag" size="s" onBackground={race.note ? "brand-medium" : "neutral-weak"} />
          <Text textVariant="body-default-m" onBackground={race.note ? "neutral-strong" : "neutral-medium"} wrap="pretty">{race.note || c.goals.noGoal}</Text>
        </Row>
      )}
    </Column>
  );
}
