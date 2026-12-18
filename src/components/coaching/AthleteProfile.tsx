"use client";

import { Column, Heading, Icon, Row, Tag, Text } from "@once-ui-system/core";
import { fill } from "../../i18n";
import type { Race } from "../../lib/coaching/days";
import type { Profile } from "../../lib/coaching/person";
import { dayText } from "./boardKit";
import { useWords } from "./useWords";

type Props = {
  profile: Profile;
  races: (Race & { unlisted?: boolean })[];
  since: string;
  demo: boolean;
  ai: boolean;
};

/** What the coach knows about a runner: their answers, races and what they agreed to. Read-only; the runner keeps it up to date. */
export function AthleteProfile({ profile, races, since, demo, ai }: Props) {
  const { lang, c } = useWords();
  const p = c.athleteProfile;
  const date = (day: string) => dayText(day, lang, { day: "numeric", month: "long", year: "numeric" });
  const section = (id: string, title: string, children: React.ReactNode) => (
    <Column as="section" aria-labelledby={id} fillWidth gap="16" background="surface" radius="l" padding="24" s={{ padding: "16" }}>
      <Heading as="h2" id={id} textVariant="heading-strong-m">{title}</Heading>
      {children}
    </Column>
  );
  const fact = (label: string, value: React.ReactNode) => (
    <Column gap="4">
      <Text textVariant="label-default-s" onBackground="neutral-medium">{label}</Text>
      {value}
    </Column>
  );
  return (
    <Column fillWidth gap="16">
      <Column gap="8">
        <Row gap="8" vertical="center" wrap>
          <Heading as="h1" textVariant="heading-strong-l">{profile.name}</Heading>
          {demo && <Tag size="s">{c.menu.demo}</Tag>}
        </Row>
        <Text textVariant="body-default-m" onBackground="neutral-medium">{fill(p.since, { date: date(since.slice(0, 10)) })}</Text>
      </Column>

      {section("answers", p.answers, (
        <Column gap="20">
          <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{p.answersText}</Text>
          {fact(p.hours, <Text textVariant="body-default-m">{profile.hours ? c.profile.hoursOptions[profile.hours] : p.notGiven}</Text>)}
          {fact(p.days, profile.days.length ? (
            <Row gap="4" wrap>
              {c.profile.dayNames.map((d, i) => profile.days.includes(i) && <Tag key={d} size="m">{d}</Tag>)}
            </Row>
          ) : <Text textVariant="body-default-m">{p.notGiven}</Text>)}
          {fact(p.injuries, <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line" }}>{profile.injuries.trim() || p.noInjuries}</Text>)}
        </Column>
      ))}

      {section("races", p.races, races.length ? (
        <Column as="ul" fillWidth gap="16" margin="0" padding="0" style={{ listStyle: "none" }}>
          {races.map((r) => (
            <Row as="li" key={r.id} gap="12">
              <Icon name="trophy" size="s" onBackground={r.main ? "brand-strong" : "neutral-medium"} />
              <Column gap="4" minWidth={0}>
                <Row gap="8" vertical="center" wrap>
                  <Text textVariant={r.main ? "label-strong-m" : "label-default-m"}>{r.name}</Text>
                  {r.main && <Tag size="s">{c.races.main}</Tag>}
                </Row>
                <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>
                  {[date(r.day), r.km ? fill(p.km, { km: r.km.toLocaleString(lang) }) : "", r.climb ? fill(c.words.climb, { n: r.climb }) : ""]
                    .filter(Boolean).join(" · ")}
                </Text>
                {r.note && <Text textVariant="body-default-s" wrap="pretty">{r.note}</Text>}
                {r.unlisted && <Text textVariant="body-default-s" onBackground="neutral-medium">{c.races.unlisted}</Text>}
              </Column>
            </Row>
          ))}
        </Column>
      ) : <Text textVariant="body-default-m" onBackground="neutral-medium">{c.races.empty}</Text>)}

      {section("assistant", p.ai, <Text textVariant="body-default-m" wrap="pretty">{ai ? p.aiOn : p.aiOff}</Text>)}
    </Column>
  );
}
