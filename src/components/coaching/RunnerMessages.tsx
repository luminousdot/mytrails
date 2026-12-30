"use client";

import { Button, ChatComposer, ChatMessage, ChatMessageList, Column, EmptyState, Feedback, Heading, Row, Switch, Text } from "@once-ui-system/core";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { fill } from "../../i18n";
import { MAX_MESSAGE, type Conversation, type Message, type Side } from "../../lib/coaching/talk";
import { loadMessages, readMessages, sendMessage, setMail, type TalkTo } from "./api";
import { dayText } from "./boardKit";
import { initials } from "./CoachShell";
import { Pill } from "./Pill";
import { useUnread } from "./Unread";
import { useWords } from "./useWords";

type Props = { /** Which side is looking. */ me: Side; /** Who they write to. */ other: string; today: string };

/**
 * The conversation between a coach and a runner. `athleteId` is the runner for a coach, null for
 * the runner's own. While it is open and looked at, it asks for new messages every 20 seconds, which also marks it read.
 */
export function RunnerMessages({ me, other, today, athleteId, start, mail }: Props & { athleteId: TalkTo; start: Conversation; mail: boolean }) {
  const { c } = useWords();
  const m = c.messages;
  const { refresh } = useUnread();
  const [messages, setMessages] = useState(start.messages);
  const [more, setMore] = useState<"yes" | "no" | "busy" | "failed">(start.more ? "yes" : "no");
  const [open, setOpen] = useState(start.open);
  const [error, setError] = useState("");
  // The last message the server gave us in order. A sent one doesn't move it: the other side may have written just before.
  const seen = useRef(start.messages.at(-1)?.seq ?? 0);
  // The text that didn't go through and its id, so trying again can't send it twice.
  const failed = useRef<{ id: string; text: string } | null>(null);

  const look = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    for (let i = 0; i < 5; i++) {
      const r = await readMessages(athleteId, seen.current);
      if (r.status === 404) return setOpen(false);
      const next = r.status === 200 ? r.data.messages ?? [] : null;
      if (!next) return;
      setOpen(r.data.open ?? true);
      if (!next.length) break;
      seen.current = next.at(-1)!.seq;
      setMessages((all) => merge(all, next));
    }
    refresh();
  }, [athleteId, refresh]);
  useEffect(() => {
    void Promise.resolve().then(look);
    const timer = setInterval(look, 20_000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [look]);

  async function send({ text }: { text: string }) {
    if (!text.trim()) return;
    const id = failed.current?.text === text ? failed.current.id : crypto.randomUUID();
    setError("");
    const r = await sendMessage(athleteId, { id, text });
    if (r.status === 200 && r.data.message) {
      failed.current = null;
      return setMessages((all) => merge(all, [r.data.message!]));
    }
    failed.current = { id, text };
    setError(r.status === 404 ? m.ended : r.status === 401 ? m.signedOut : m.failed);
    throw new Error("not sent"); // Keeps the text in the field.
  }

  async function earlier() {
    setMore("busy");
    const r = await loadMessages(athleteId, messages[0].seq);
    if (r.status !== 200 || !r.data.messages) return setMore("failed");
    setMessages((all) => merge(all, r.data.messages!));
    setMore(r.data.more ? "yes" : "no");
  }

  return (
    <Frame title={m.title}>
      {more !== "no" && (
        <Column fillWidth gap="8" horizontal="center">
          <Button size="s" variant="secondary" loading={more === "busy"} disabled={more === "busy"} onClick={earlier}>{m.earlier}</Button>
          <div aria-live="polite">{more === "failed" && <Text textVariant="body-default-s">{m.earlierFailed}</Text>}</div>
        </Column>
      )}
      {messages.length === 0 && <EmptyState icon="chat" title={m.emptyTitle} description={open ? fill(m.emptyText, { name: other }) : undefined} paddingY="40" />}
      <Thread messages={messages} me={me} other={other} today={today}>
        {open ? (
          <ChatComposer aria-label={fill(c.feed.commentTo, { runner: other })} placeholder={fill(c.feed.commentTo, { runner: other })} sendLabel={c.feed.send} sendIcon="arrowUp"
            maxLength={MAX_MESSAGE} onSend={send} />
        ) : <Feedback tone="neutral" description={m.ended} />}
        <div aria-live="polite">{error && <Feedback tone="danger" description={error} />}</div>
      </Thread>
      {open && <MailSwitch start={mail} />}
    </Frame>
  );
}

/** A demo runner's made-up conversation. What is written here goes nowhere, and it says so. */
export function DemoMessages({ me, other, today, start }: Props & { start: Message[] }) {
  const { c } = useWords();
  const m = c.messages;
  const [messages, setMessages] = useState(start);
  return (
    <Frame title={m.title} demo={c.menu.demo}>
      <Thread messages={messages} me={me} other={other} today={today}>
        <ChatComposer aria-label={fill(c.feed.commentTo, { runner: other })} placeholder={fill(c.feed.commentTo, { runner: other })} sendLabel={c.feed.send} sendIcon="arrowUp" maxLength={MAX_MESSAGE}
          onSend={({ text }) => { if (text.trim()) setMessages((all) => [...all, { id: crypto.randomUUID(), seq: 0, from: me, day: today, text: text.trim() }]); }} />
        <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{m.demo}</Text>
      </Thread>
    </Frame>
  );
}

function Frame({ title, demo, children }: { title: string; demo?: string; children: ReactNode }) {
  return (
    <Column maxWidth="s" gap="16">
      <Row gap="8" vertical="center">
        <Heading as="h1" textVariant="heading-strong-l">{title}</Heading>
        {demo && <Pill size="s">{demo}</Pill>}
      </Row>
      {children}
    </Column>
  );
}

/** The messages, and under them the field to write in. */
function Thread({ messages, me, other, today, children }: Props & { messages: Message[]; children: ReactNode }) {
  const { lang, c } = useWords();
  const end = useRef<HTMLDivElement>(null);
  const last = messages.at(-1)?.id;
  const opened = useRef(last);
  // Opens at the latest message, and stays there as they write; earlier ones don't move it.
  // A phone opens at the top, where the runner's other pages are.
  useEffect(() => {
    if (last !== opened.current || matchMedia("(min-width: 769px)").matches) end.current?.scrollIntoView({ block: "end" });
  }, [last]);
  const day = (d: string) => (d === today ? c.board.todayShort : dayText(d, lang, { weekday: "short", day: "numeric", month: "short" }));
  return (
    <Column fillWidth gap="16">
      {messages.length > 0 && (
        <ChatMessageList aria-label={c.messages.title} fillWidth gap="16">
          {messages.map((x) => (
            <ChatMessage key={x.id} from={x.from === me ? "self" : "other"} time={[day(x.day), x.time].filter(Boolean).join(" ")}
              {...(x.from !== me && { name: other, avatarProps: { value: initials(other) } })}>
              {x.run && <Text as="span" textVariant="label-default-s" onBackground="neutral-medium" style={{ display: "block" }}>{x.run}</Text>}
              <span style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{x.text}</span>
            </ChatMessage>
          ))}
        </ChatMessageList>
      )}
      <Column ref={end} fillWidth gap="8" style={{ scrollMarginBottom: "1.5rem" }}>{children}</Column>
    </Column>
  );
}

/** Here and not in Settings, because a coach has no Settings page. */
function MailSwitch({ start }: { start: boolean }) {
  const { c } = useWords();
  const m = c.messages;
  const [on, setOn] = useState(start);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  async function change(next: boolean) {
    setState("busy");
    const r = await setMail(next);
    if (r.status === 200) setOn(next);
    setState(r.status === 200 ? "idle" : "failed");
  }
  return (
    <Column fillWidth gap="8" paddingTop="8">
      <Switch id="message-mail" checked={on} loading={state === "busy"} disabled={state === "busy"} onCheckedChange={change} label={m.mail} description={m.mailText} />
      <div aria-live="polite">{state === "failed" && <Feedback tone="danger" description={m.mailFailed} />}</div>
    </Column>
  );
}

/** Both lists without repeats, in the order they were sent. */
const merge = (a: Message[], b: Message[]) => [...new Map([...a, ...b].map((x) => [x.id, x])).values()].sort((x, y) => x.seq - y.seq);
