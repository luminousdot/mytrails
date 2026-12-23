"use client";

import { Avatar, Button, Card, Column, EmptyState, Heading, Icon, Input, Row, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import type { FeedRun } from "../../lib/coaching/demoRuns";
import { fold } from "../../lib/race-utils";
import { initials, raceLine, type MenuAthlete } from "./CoachShell";
import { InviteDialog } from "./InviteDialog";
import { Pill } from "./Pill";
import { Attention, RunFeed } from "./RunFeed";
import { useWords } from "./useWords";

/** The coach's Home: their runners, by name, and beside them the feed of what they did. Choosing one opens their calendar. */
export function CoachHome({ athletes, runs, today }: { athletes: MenuAthlete[]; runs: FeedRun[]; today: string }) {
  const { lang, c } = useWords();
  const m = c.menu;
  const [query, setQuery] = useState("");
  const [inviting, setInviting] = useState(false);
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = athletes.filter((a) => words.every((w) => fold(a.name).includes(w)));
  const invite = <Button size="s" variant="secondary" prefixIcon="plus" onClick={() => setInviting(true)}>{m.invite}</Button>;
  const list = (
    <Column maxWidth="s" gap="24" style={runs.length ? { flex: "0 1 22rem", minWidth: 0 } : undefined} m={{ style: { flex: "none" }, maxWidth: undefined }}>
      <Row fillWidth horizontal="between" vertical="center" gap="16" wrap>
        <Heading as="h1" textVariant="display-strong-s">{m.athletes}</Heading>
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
  if (!runs.length) return list;
  return (
    <Row fillWidth gap="32" vertical="start" m={{ direction: "column" }}>
      {/* On a narrow screen it comes before the runners, however many there are. */}
      <Column hide fillWidth m={{ hide: false }}><Attention id="attention-top" runs={runs} today={today} /></Column>
      {list}
      <Column flex={1} minWidth={0} maxWidth="s" gap="32" m={{ fillWidth: true }}>
        <Column fillWidth m={{ hide: true }}><Attention id="attention" runs={runs} today={today} /></Column>
        <RunFeed runs={runs} today={today} />
      </Column>
    </Row>
  );
}
