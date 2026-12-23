"use client";

import { ChatComposer, ChatMessage, ChatMessageList, Column, EmptyState, Heading, Row, Text } from "@once-ui-system/core";
import { useEffect, useRef, useState } from "react";
import { fill } from "../../i18n";
import type { Message } from "../../lib/coaching/demoMessages";
import { dayText } from "./boardKit";
import { initials } from "./CoachShell";
import { Pill } from "./Pill";
import { useWords } from "./useWords";

/**
 * The conversation between a coach and a runner, from the side of `me`; `other` is who they
 * write to. A demo: it is made up, and what is written goes nowhere. Otherwise there is no field to write in,
 * so nobody thinks a message was sent.
 */
export function RunnerMessages({ me, other, demo, start, today }: { me: Message["from"]; other: string; demo: boolean; start: Message[]; today: string }) {
  const { lang, c } = useWords();
  const m = c.messages;
  const [messages, setMessages] = useState(start);
  const end = useRef<HTMLDivElement>(null);
  // Opens at the latest message, and stays there as they write. A phone opens at the
  // top, where the runner's other pages are.
  useEffect(() => {
    if (messages.length > start.length || matchMedia("(min-width: 769px)").matches) end.current?.scrollIntoView({ block: "end" });
  }, [messages.length, start.length]);
  const day = (d: string) => (d === today ? c.board.todayShort : dayText(d, lang, { weekday: "short", day: "numeric", month: "short" }));
  return (
    <Column maxWidth="s" gap="16">
      <Row gap="8" vertical="center">
        <Heading as="h1" textVariant="heading-strong-l">{m.title}</Heading>
        {demo && <Pill size="s">{c.menu.demo}</Pill>}
      </Row>
      {!demo ? <EmptyState icon="chat" title={m.soonTitle} description={me === "coach" ? fill(m.soonText, { runner: other }) : fill(c.runner.messagesSoon, { coach: other })} paddingY="40" /> : (
        <Column fillWidth gap="16">
          <ChatMessageList aria-label={m.title} fillWidth gap="16">
            {messages.map((x) => (
              <ChatMessage key={x.id} from={x.from === me ? "self" : "other"} time={day(x.day)}
                {...(x.from !== me && { name: other, avatarProps: { value: initials(other) } })}>
                {x.run && <Text as="span" textVariant="label-default-s" onBackground="neutral-medium" style={{ display: "block" }}>{x.run}</Text>}
                {x.text}
              </ChatMessage>
            ))}
          </ChatMessageList>
          <Column ref={end} fillWidth gap="8" style={{ scrollMarginBottom: "1.5rem" }}>
          <ChatComposer aria-label={fill(c.feed.commentTo, { runner: other })} placeholder={fill(c.feed.commentTo, { runner: other })} sendLabel={c.feed.send} sendIcon="arrowUp" maxLength={2000}
            onSend={({ text }) => { if (text.trim()) setMessages((all) => [...all, { id: crypto.randomUUID(), from: me, day: today, text: text.trim() }]); }} />
          <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{m.demo}</Text>
          </Column>
        </Column>
      )}
    </Column>
  );
}
