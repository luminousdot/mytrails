"use client";

import { Avatar, Button, Card, ChatComposer, Column, EmptyState, Feedback, Heading, Icon, Reactions, Row, SmartLink, Text } from "@once-ui-system/core";
import { useRef, useState } from "react";
import { fill, localePath } from "../../i18n";
import { addDays } from "../../lib/coaching/days";
import { needsAttention, type FeedRun } from "../../lib/coaching/report";
import { MAX_MESSAGE, REACTIONS, type Comment, type RunTalk, type Talk } from "../../lib/coaching/talk";
import { reactTo, sendMessage } from "./api";
import { dayText } from "./boardKit";
import { initials } from "./CoachShell";
import { Pill } from "./Pill";
import { OutcomePill, RunResult } from "./RunResult";
import { badge, useUnread } from "./Unread";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

const STEP = 8;

/** Set on the runner's own feed: the coach they write to, or null when nobody coaches them. */
type Own = { coach: string | null };

/**
 * What the runners did, newest first, one post each, after the feed in Once UI's Social
 * blocks. Comments are messages in the runner's conversation with their coach. On demo
 * runners' made-up runs neither comments nor reactions are stored.
 */
export function RunFeed({ runs, talk, today, title, own }: { runs: FeedRun[]; talk: Talk; today: string; /** One runner's feed is a page of its own, with this heading. */ title?: string; own?: Own }) {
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
      {runs.slice(0, shown).map((run) => <Post key={run.id} run={run} talk={talk[run.id]} today={today} own={own} />)}
      {runs.length > shown && <Row horizontal="center"><Button variant="secondary" onClick={() => setShown(shown + STEP)}>{f.more}</Button></Row>}
    </Column>
  );
}

/** Runners whose messages wait to be read. */
export function NewMessages({ athletes }: { athletes: { id: string; name: string }[] }) {
  const { lang, c } = useWords();
  const { runners } = useUnread();
  const waiting = athletes.filter((a) => runners[a.id]);
  if (!waiting.length) return null;
  return (
    <Column as="section" aria-labelledby="new-messages" fillWidth gap="12">
      <Heading as="h2" id="new-messages" textVariant="heading-strong-l">{c.messages.unread}</Heading>
      <Column as="ul" fillWidth gap="8" margin="0" padding="0" style={{ listStyle: "none" }}>
        {waiting.map((a) => (
          <Row as="li" key={a.id} fillWidth>
            <Card fillWidth href={localePath(lang, `/coach/athletes/${encodeURIComponent(a.id)}/messages`)} radius="l" padding="12" gap="12" vertical="center" background="brand-alpha-weak" border="transparent">
              <Icon name="chat" size="s" onBackground="brand-medium" />
              <Row flex={1} minWidth={0}><Text textVariant="label-strong-m">{a.name}</Text></Row>
              <Pill size="s" tone="brand">{badge(runners[a.id])}</Pill>
              <Icon name="chevronRight" size="s" onBackground="neutral-medium" />
            </Card>
          </Row>
        ))}
      </Column>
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

function Post({ run, talk, today, own }: { run: FeedRun; talk?: RunTalk; today: string; own?: Own }) {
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

      {run.demo ? <DemoReplies writeTo={fill(f.commentTo, { runner: run.athlete.name })} /> : <Replies run={run} start={talk} own={own} />}
    </Column>
  );
}

function Said({ name, text }: { name: string; text: string }) {
  return (
    <Row fillWidth gap="12">
      <Icon name="person" size="s" onBackground="brand-medium" />
      <Column flex={1} minWidth={0} gap="2">
        <Text textVariant="label-strong-s">{name}</Text>
        <Text textVariant="body-default-m" wrap="pretty" style={{ overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{text}</Text>
      </Column>
    </Row>
  );
}

/** Reactions and comments on a real run. A comment is a message, so it needs someone to read it. */
function Replies({ run, start, own }: { run: FeedRun; start?: RunTalk; own?: Own }) {
  const { c } = useWords();
  const f = c.feed;
  const [comments, setComments] = useState<Comment[]>(start?.comments ?? []);
  const [mine, setMine] = useState(start?.mine ?? []);
  const [counts, setCounts] = useState(start?.counts ?? {});
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  // The text that didn't go through and its id, so trying again can't send it twice.
  const failed = useRef<{ id: string; text: string } | null>(null);
  const me = own ? "runner" : "coach";
  const other = own ? own.coach : run.athlete.name;
  const writeTo = fill(f.commentTo, { runner: other ?? "" });

  function show(reaction: string, on: boolean) {
    setMine((all) => (on ? [...all.filter((x) => x !== reaction), reaction] : all.filter((x) => x !== reaction)));
    setCounts((all) => ({ ...all, [reaction]: Math.max(0, (all[reaction] ?? 0) + (on ? 1 : -1)) }));
  }
  async function react(reaction: string, on: boolean) {
    setError("");
    show(reaction, on);
    const r = await reactTo(run.id, reaction, on);
    if (r.status === 200) return;
    show(reaction, !on);
    setError(f.reactFailed);
  }
  async function send({ text }: { text: string }) {
    if (!text.trim()) return;
    const id = failed.current?.text === text ? failed.current.id : crypto.randomUUID();
    setError("");
    const r = await sendMessage(own ? null : run.athlete.id, { id, text, run: run.id });
    if (r.status !== 200 || !r.data.message) {
      failed.current = { id, text };
      setError(r.status === 401 ? c.messages.signedOut : r.status === 404 ? f.commentGone : c.messages.failed);
      throw new Error("not sent"); // Keeps the text in the field.
    }
    failed.current = null;
    setComments((all) => [...all, { id, from: me, name: "", text: r.data.message!.text }]);
    setWriting(false);
  }

  if (!other && !comments.length && !Object.keys(counts).length) return null;
  return (
    <>
      <Row fillWidth gap="8" vertical="center" wrap>
        <Reactions options={REACTIONS.map((r, i) => ({ value: r, label: f.reactions[i] }))} multiple addLabel={f.react} aria-label={f.reactionsLabel}
          counts={counts} value={mine} disabled={!other} picker={!!other} onValueChange={(_, { option, selected }) => react(option.value, selected)} />
        {other && <Button size="s" variant="tertiary" prefixIcon="chat" aria-expanded={writing} onClick={() => setWriting(!writing)}>{f.comment}</Button>}
      </Row>
      {comments.map((x) => <Said key={x.id} name={x.from === me ? f.you : x.name} text={x.text} />)}
      {writing && <ChatComposer aria-label={writeTo} placeholder={writeTo} sendLabel={f.send} sendIcon="arrowUp" maxLength={MAX_MESSAGE} onSend={send} />}
      <div aria-live="polite">{error && <Feedback tone="danger" description={error} />}</div>
    </>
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
      {comments.map((text, i) => <Said key={i} name={f.you} text={text} />)}
      {writing && (
        <ChatComposer aria-label={writeTo} placeholder={writeTo}
          sendLabel={f.send} sendIcon="arrowUp" maxLength={MAX_MESSAGE}
          onSend={({ text }) => { if (text.trim()) { setComments([...comments, text.trim()]); setWriting(false); } }} />
      )}
    </>
  );
}

const runnerHref = (lang: Parameters<typeof localePath>[0], run: FeedRun) => localePath(lang, `/coach/athletes/${encodeURIComponent(run.athlete.id)}`);

