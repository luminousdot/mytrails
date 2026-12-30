"use client";

import { Avatar, Background, Card, Column, Heading, HoverCard, Icon, Input, Row, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import { fold } from "../../lib/race-utils";
import { initials, raceLine, type MenuAthlete } from "./CoachShell";
import { Pill } from "./Pill";
import { badge, useUnread } from "./Unread";
import { useWords } from "./useWords";

/**
 * The coach's runners in the side panel on Home, from Once UI's Sidebar5 block (members).
 * A row opens the runner's calendar at once; the block's profile card shows on hover or focus.
 */
export function RunnerList({ athletes }: { athletes: MenuAthlete[] }) {
  const { lang, c } = useWords();
  const m = c.menu;
  const { runners: unread } = useUnread();
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = athletes.filter((a) => words.every((w) => fold(a.name).includes(w)));
  const groups = [
    { title: m.raceAhead, members: shown.filter((a) => a.race).sort((a, b) => a.race!.day.localeCompare(b.race!.day)) },
    { title: m.noRace, members: shown.filter((a) => !a.race) },
  ].filter((g) => g.members.length);
  return (
    <Column fillWidth gap="16">
      <Heading as="h2" textVariant="label-strong-m">{m.athletes}</Heading>
      {athletes.length === 0 ? <Text textVariant="body-default-s" onBackground="neutral-medium">{m.none}</Text> : (
        <Input id="panel-runner-search" type="search" size="s" placeholder={m.search} aria-label={m.search} value={query} onValueChange={setQuery}
          prefix={<Icon name="search" size="s" onBackground="neutral-medium" />} />
      )}
      {athletes.length > 0 && shown.length === 0 && (
        <Text role="status" textVariant="body-default-s" onBackground="neutral-medium">{fill(m.noMatchFor, { q: query.trim() })}</Text>
      )}
      {groups.map((group) => (
        <Column key={group.title} as="section" aria-label={group.title} fillWidth gap="2">
          <Row vertical="center" gap="8" paddingBottom="4" textVariant="label-default-s" onBackground="neutral-medium">
            <Text>{group.title}</Text>
            <Row width="4" height="4" radius="full" background="neutral-strong" />
            <Text>{group.members.length}</Text>
          </Row>
          {group.members.map((a) => (
            <HoverCard key={a.id} fillWidth placement="right-start" touch="disable" delay={300} trigger={
              <Card fillWidth href={localePath(lang, `/coach/athletes/${encodeURIComponent(a.id)}`)} paddingY="8" paddingX="8" radius="m" gap="12" vertical="center"
                border="transparent" background="transparent">
                <Avatar size="s" value={initials(a.name)} aria-hidden />
                <Column flex={1} minWidth={0} gap="2">
                  <Text textVariant="label-strong-s" truncate>{a.name}</Text>
                  {a.race && <Text textVariant="body-default-xs" onBackground="neutral-medium" truncate>{raceLine(a, lang)}</Text>}
                </Column>
                {unread[a.id] > 0 && <Pill size="s" tone="brand">{badge(unread[a.id])}</Pill>}
              </Card>
            }>
              <Preview athlete={a} />
            </HoverCard>
          ))}
        </Column>
      ))}
    </Column>
  );
}

/** The block's member card: a cover, the photo over its edge, and what the coach needs to remember. */
function Preview({ athlete: a }: { athlete: MenuAthlete }) {
  const { lang, c } = useWords();
  const p = c.athleteProfile;
  return (
    <Column width="18rem" background="page" radius="l" overflow="hidden" shadow="l">
      <Row fillWidth height="80" background="brand-alpha-weak">
        <Background position="absolute" top="0" left="0" fill pointerEvents="none" aria-hidden
          gradient={{ display: true, x: 20, y: 0, width: 120, height: 200, colorStart: "brand-alpha-strong", colorEnd: "static-transparent" }}
          lines={{ display: true, size: "16", thickness: 1, angle: 45, color: "brand-alpha-weak", opacity: 60 }} />
      </Row>
      <Column paddingX="20" paddingBottom="20" gap="12">
        <Row fitWidth padding="4" radius="full" background="surface" style={{ marginTop: "-2.5rem" }}><Avatar size="l" value={initials(a.name)} aria-hidden /></Row>
        <Column gap="2">
          <Row gap="8" vertical="center" wrap>
            <Text textVariant="heading-strong-s">{a.name}</Text>
            {a.demo && <Pill size="s">{c.menu.demo}</Pill>}
          </Row>
          <Text textVariant="body-default-s" onBackground="neutral-medium">{raceLine(a, lang) ?? c.menu.noRace}</Text>
        </Column>
        {a.days.length > 0 && <Line label={p.days} value={a.days.map((d) => c.profile.dayNames[d]).join(", ")} />}
        <Line label={p.injuries} value={a.injuries.trim() || p.noInjuries} />
      </Column>
    </Column>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Column gap="2">
      <Text textVariant="label-default-s" onBackground="neutral-medium">{label}</Text>
      <Text textVariant="body-default-s" wrap="pretty">{value}</Text>
    </Column>
  );
}
