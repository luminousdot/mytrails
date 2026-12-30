"use client";

import { Avatar, Button, Card, Column, EmptyState, Heading, Icon, Input, Row, Text, useSidebar } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import type { FeedRun } from "../../lib/coaching/report";
import type { Talk } from "../../lib/coaching/talk";
import { fold } from "../../lib/race-utils";
import { initials, raceLine, type MenuAthlete } from "./CoachShell";
import { InviteDialog } from "./InviteDialog";
import { Pill } from "./Pill";
import { Attention, NewMessages, RunFeed } from "./RunFeed";
import { useWords } from "./useWords";

/** The coach's Home: who needs attention and the feed of what runners did, or the runners alone while there is no feed. */
export function CoachHome({ athletes, runs, talk, today }: { athletes: MenuAthlete[]; runs: FeedRun[]; talk: Talk; today: string }) {
  const { lang, c } = useWords();
  const m = c.menu;
  const { collapsed } = useSidebar();
  const [query, setQuery] = useState("");
  const [inviting, setInviting] = useState(false);
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = athletes.filter((a) => words.every((w) => fold(a.name).includes(w)));
  const invite = <Button size="s" variant="secondary" prefixIcon="plus" onClick={() => setInviting(true)}>{m.invite}</Button>;
  const list = (
    <Column maxWidth="s" gap="24">
      <Row fillWidth horizontal="between" vertical="center" gap="16" wrap>
        <Heading as={runs.length ? "h2" : "h1"} textVariant={runs.length ? "heading-strong-l" : "display-strong-s"}>{m.athletes}</Heading>
        {athletes.length > 0 && invite}
      </Row>
      {athletes.length === 0 ? (
        <EmptyState title={m.emptyTitle} description={m.emptyText} action={invite} />
      ) : (
        <>
          <Input id="runner-search" type="search" size="m" placeholder={m.search} aria-label={m.search} value={query} onValueChange={setQuery}
            prefix={<Icon name="search" size="s" onBackground="neutral-medium" />} />
          <Column as="ul" fillWidth gap="8" margin="0" padding="0" style={{ listStyle: "none" }}>
            {shown.map((a) => (
              <Row as="li" key={a.id} fillWidth>
                <Card fillWidth href={localePath(lang, `/coach/athletes/${encodeURIComponent(a.id)}`)} radius="l" padding="12" gap="12" vertical="center"
                  background="neutral-alpha-weak" border="transparent">
                  <Avatar size="m" value={initials(a.name)} aria-hidden />
                  <Column flex={1} minWidth="0" gap="2">
                    <Row gap="8" vertical="center">
                      <Text textVariant="label-strong-m" truncate>{a.name}</Text>
                      {a.demo && a.name !== m.demo && <Pill size="s">{m.demo}</Pill>}
                    </Row>
                    <Text textVariant="body-default-s" onBackground="neutral-medium" truncate>{raceLine(a, lang) ?? m.noRace}</Text>
                  </Column>
                  <Icon name="chevronRight" size="s" onBackground="neutral-medium" />
                </Card>
              </Row>
            ))}
          </Column>
          {shown.length === 0 && (
            <Text role="status" textVariant="body-default-m" onBackground="neutral-medium">{fill(m.noMatchFor, { q: query.trim() })}</Text>
          )}
        </>
      )}
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </Column>
  );
  if (!runs.length) return <Column maxWidth="s" gap="32"><NewMessages athletes={athletes} />{list}</Column>;
  return (
    <Column maxWidth="s" gap="32">
      <Heading as="h1" textVariant="display-strong-s">{m.home}</Heading>
      <NewMessages athletes={athletes} />
      <Attention runs={runs} today={today} />
      {/* The sidebar lists the runners where it has room for names. */}
      <Column hide={!collapsed} m={{ hide: false }} fillWidth>{list}</Column>
      <RunFeed runs={runs} talk={talk} today={today} />
    </Column>
  );
}
