"use client";

import { Avatar, Button, Card, ChatComposer, Column, EmptyState, Grid, Heading, Icon, Reactions, Row, SmartLink, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import { addDays } from "../../lib/coaching/days";
import { needsAttention, type FeedRun } from "../../lib/coaching/demoRuns";
import { clock } from "../../lib/coaching/workout";
import { dayText } from "./boardKit";
import { initials } from "./CoachShell";
import { Pill } from "./Pill";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

const STEP = 8;

/** Set on the runner's own page: who they write to, if anyone coaches them. */
type Own = { coach: string | null };

/**
 * What the runners did, newest first, one post each, after the feed in Once UI's Social
 * blocks. A demo: the runs are made up, and reactions and comments aren't stored.
 */
export function RunFeed({ runs, today, title, own }: { runs: FeedRun[]; today: string; /** One runner's feed is a page of its own, with this heading. */ title?: string; own?: Own }) {
  const { c } = useWords();
  const f = c.feed;
  const [shown, setShown] = useState(STEP);
  return (
    <Column as="section" aria-labelledby="feed" fillWidth gap="16">
      <Column gap="4">
        <Heading as={title ? "h1" : "h2"} id="feed" textVariant="heading-strong-l">{title ?? f.title}</Heading>
        {runs.length > 0 && <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{own ? c.runner.feedDemo : f.demo}</Text>}
      </Column>
      {runs.length === 0 && <EmptyState icon="shoe" title={f.emptyTitle} description={f.emptyText} paddingY="40" />}
      {runs.slice(0, shown).map((run) => <Post key={run.id} run={run} today={today} own={own} />)}
      {runs.length > shown && <Row horizontal="center"><Button variant="secondary" onClick={() => setShown(shown + STEP)}>{f.more}</Button></Row>}
    </Column>
  );
}

/** Runners with pain or a missed run, before anything else. */
export function Attention({ runs, today }: { runs: FeedRun[]; today: string }) {
  const { lang, c } = useWords();
  const f = c.feed;
  const attention = needsAttention(runs, today);
  if (!attention.length) return null;
  return (
    <Column as="section" aria-labelledby="attention" fillWidth gap="12">
      <Heading as="h2" id="attention" textVariant="heading-strong-l">{f.attention}</Heading>
      <Column as="ul" fillWidth gap="8" margin="0" padding="0" style={{ listStyle: "none" }}>
        {attention.map((run) => (
          <Row as="li" key={run.id} fillWidth>
            <Card fillWidth href={runnerHref(lang, run)} radius="l" padding="12" gap="12" vertical="center" background="brand-alpha-weak" border="transparent">
              <Icon name={run.pain ? "warning" : "calendar"} size="s" onBackground="brand-medium" />
              <Column flex={1} minWidth={0} gap="2">
                <Text textVariant="label-strong-m">{run.athlete.name}</Text>
                <Text textVariant="body-default-s" onBackground="neutral-medium">
                  {[run.pain ? `${f.pain}: ${run.pain}` : `${f.outcome.missed}: ${run.workout.name}`, dayText(run.day, lang, { day: "numeric", month: "short" })].join(" · ")}
                </Text>
              </Column>
              <Icon name="chevronRight" size="s" onBackground="neutral-medium" />
            </Card>
          </Row>
        ))}
      </Column>
    </Column>
  );
}

function Post({ run, today, own }: { run: FeedRun; today: string; own?: Own }) {
  const { lang, c } = useWords();
  const f = c.feed;
  const [comments, setComments] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  const { result } = run;
  const name = <Text textVariant="label-strong-m" onBackground="neutral-strong">{run.athlete.name}</Text>;
  const writeTo = fill(f.commentTo, { runner: own ? own.coach ?? "" : run.athlete.name });
  const day = run.day === today ? c.board.todayShort : run.day === addDays(today, -1) ? f.yesterday
    : dayText(run.day, lang, { weekday: "long", day: "numeric", month: "long" });
  const number = (n: number) => n.toLocaleString(lang === "sr" ? "sr-Latn-RS" : "en-GB");
  return (
    <Column as="article" aria-label={`${run.athlete.name}, ${run.workout.name}`} fillWidth gap="16" padding="20" radius="l" background="neutral-alpha-weak" s={{ padding: "16" }}>
      <Row fillWidth gap="12" vertical="center">
        <Avatar size="m" value={initials(run.athlete.name)} aria-hidden />
        <Column flex={1} minWidth={0} gap="2">
          {own ? name : <SmartLink href={runnerHref(lang, run)}>{name}</SmartLink>}
          <Text textVariant="body-default-s" onBackground="neutral-medium">{day}</Text>
        </Column>
        <Pill size="s" tone={run.outcome === "done" ? "brand" : "neutral"} prefixIcon={run.outcome === "done" ? "check" : undefined}>{f.outcome[run.outcome]}</Pill>
      </Row>

      <Column gap="8">
        <Text textVariant="heading-strong-m" style={{ overflowWrap: "anywhere" }}>{run.workout.name}</Text>
        {run.note && <Text textVariant="body-default-m" wrap="pretty">{run.note}</Text>}
      </Column>

      <WorkoutBars items={run.workout.items} />

      {result && (
        <Grid columns="4" gap="12" s={{ columns: "2" }}>
          <Figure label={f.time} value={clock(result.seconds)} hint={`${f.planned} ${clock(run.plannedSeconds)}`} />
          <Figure label={f.distance} value={`${number(result.km)} km`} hint={`${clock(Math.round(result.seconds / result.km))} /km`} />
          <Figure label={f.climb} value={`${number(result.climb)} m`} />
          <Figure label={f.heart} value={number(result.heart)} />
        </Grid>
      )}
      {result && (
        <Row gap="8" wrap>
          <Pill size="m">{f.feeling[result.feeling - 1]}</Pill>
          <Pill size="m">{`${f.effort} ${result.effort}/10`}</Pill>
          {run.pain && <Pill size="m" prefixIcon="warning">{`${f.pain}: ${run.pain}`}</Pill>}
        </Row>
      )}

      <Row fillWidth gap="8" vertical="center" wrap>
        <Reactions options={REACTIONS.map((r, i) => ({ value: r, label: f.reactions[i] }))} multiple addLabel={f.react} aria-label={f.reactionsLabel} counts={{}} />
        {(!own || own.coach) && <Button size="s" variant="tertiary" prefixIcon="chat" aria-expanded={writing} onClick={() => setWriting(!writing)}>{f.comment}</Button>}
      </Row>
      {comments.map((text, i) => (
        <Row key={i} fillWidth gap="12">
          <Icon name="person" size="s" onBackground="brand-medium" />
          <Column flex={1} minWidth={0} gap="2">
            <Text textVariant="label-strong-s">{f.you}</Text>
            <Text textVariant="body-default-m" wrap="pretty" style={{ overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{text}</Text>
          </Column>
        </Row>
      ))}
      {writing && (
        <ChatComposer aria-label={writeTo} placeholder={writeTo}
          sendLabel={f.send} sendIcon="arrowUp" maxLength={1000}
          onSend={({ text }) => { if (text.trim()) { setComments([...comments, text.trim()]); setWriting(false); } }} />
      )}
    </Column>
  );
}

const runnerHref = (lang: Parameters<typeof localePath>[0], run: FeedRun) => localePath(lang, `/coach/athletes/${encodeURIComponent(run.athlete.id)}`);

const REACTIONS = ["👍", "👏", "💪", "🔥", "❤️"];

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Column gap="2">
      <Text textVariant="label-default-s" onBackground="neutral-medium">{label}</Text>
      <Text textVariant="heading-strong-m" data-tabular>{value}</Text>
      {hint && <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>{hint}</Text>}
    </Column>
  );
}
