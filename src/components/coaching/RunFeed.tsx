"use client";

import { Avatar, Button, Card, ChatComposer, Column, EmptyState, Heading, Icon, Reactions, Row, SmartLink, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import { addDays } from "../../lib/coaching/days";
import { needsAttention, type FeedRun } from "../../lib/coaching/report";
import { dayText } from "./boardKit";
import { initials } from "./CoachShell";
import { Pill } from "./Pill";
import { OutcomePill, RunResult } from "./RunResult";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

const STEP = 8;

/**
 * What the runners did, newest first, one post each, after the feed in Once UI's Social
 * blocks. Reactions and comments are only on demo runners' made-up runs, and aren't stored.
 */
export function RunFeed({ runs, today, title, own }: { runs: FeedRun[]; today: string; /** One runner's feed is a page of its own, with this heading. */ title?: string; own?: boolean }) {
  const { lang, c } = useWords();
  const f = c.feed;
  const [shown, setShown] = useState(STEP);
  return (
    <Column as="section" aria-labelledby="feed" fillWidth gap="16">
      <Column gap="4">
        <Heading as={title ? "h1" : "h2"} id="feed" textVariant="heading-strong-l">{title ?? f.title}</Heading>
        {runs.some((r) => r.demo) && <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{f.demo}</Text>}
      </Column>
      {runs.length === 0 && <EmptyState icon="shoe" title={f.emptyTitle} description={own ? c.runner.feedEmpty : f.emptyText} paddingY="40"
        action={own && <Button size="s" variant="secondary" prefixIcon="calendar" href={localePath(lang, "/coach/training")}>{c.runner.openCalendar}</Button>} />}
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

function Post({ run, today, own }: { run: FeedRun; today: string; own?: boolean }) {
  const { lang, c } = useWords();
  const f = c.feed;
  const name = <Text textVariant="label-strong-m" onBackground="neutral-strong">{run.athlete.name}</Text>;
  const day = run.day === today ? c.board.todayShort : run.day === addDays(today, -1) ? f.yesterday
    : dayText(run.day, lang, { weekday: "long", day: "numeric", month: "long" });
  return (
    <Column as="article" aria-label={`${run.athlete.name}, ${run.workout.name}`} fillWidth gap="16" padding="20" radius="l" background="neutral-alpha-weak" s={{ padding: "16" }}>
      <Row fillWidth gap="12" vertical="center">
        <Avatar size="m" value={initials(run.athlete.name)} aria-hidden />
        <Column flex={1} minWidth={0} gap="2">
          <Row gap="8" vertical="center" wrap>
            {own ? name : <SmartLink href={runnerHref(lang, run)}>{name}</SmartLink>}
            {run.demo && <Pill size="s">{c.menu.demo}</Pill>}
          </Row>
          <Text textVariant="body-default-s" onBackground="neutral-medium">{day}</Text>
        </Column>
        <OutcomePill outcome={run.outcome} />
      </Row>

      <Column gap="8">
        <Text textVariant="heading-strong-m" style={{ overflowWrap: "anywhere" }}>{run.workout.name}</Text>
        {run.note && <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{run.note}</Text>}
      </Column>

      <WorkoutBars items={run.workout.items} />

      <RunResult run={run} />

      {run.demo && <DemoReplies writeTo={fill(f.commentTo, { runner: run.athlete.name })} />}
    </Column>
  );
}

/** Reacting and commenting, to see how it would look. Nothing is stored. */
function DemoReplies({ writeTo }: { writeTo: string }) {
  const { c } = useWords();
  const f = c.feed;
  const [comments, setComments] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  return (
    <>
      <Row fillWidth gap="8" vertical="center" wrap>
        <Reactions options={REACTIONS.map((r, i) => ({ value: r, label: f.reactions[i] }))} multiple addLabel={f.react} aria-label={f.reactionsLabel} counts={{}} />
        <Button size="s" variant="tertiary" prefixIcon="chat" aria-expanded={writing} onClick={() => setWriting(!writing)}>{f.comment}</Button>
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
    </>
  );
}

const runnerHref = (lang: Parameters<typeof localePath>[0], run: FeedRun) => localePath(lang, `/coach/athletes/${encodeURIComponent(run.athlete.id)}`);

const REACTIONS = ["👍", "👏", "💪", "🔥", "❤️"];
