"use client";

import {
  Button,
  ChatMessage,
  ChatMessageList,
  Column,
  Drawer,
  Row,
  SmartLink,
  Tag,
  Text,
  TypingIndicator,
  useLayout,
} from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fill, localePath, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { answer, samGroups, type SamAnswer, type SamGroup, type SamQuestion, type SamRace } from "../lib/ask-sam";
import { formatDates, formatKm, place } from "../lib/race-utils";
import { ALL_RACES_ID } from "./HomeSections";
import { Sam } from "./Sam";

type Turn = { id: number; question: SamQuestion; answer: SamAnswer | null };

// A beat of "thinking" so the answer reads as Sam's reply, not a jump.
const THINK_MS = 600;

/**
 * Ask Sam: a floating button with Sam's face that opens a panel of questions.
 * Each question is a saved filter (lib/ask-sam.ts), so every answer is real
 * races from the calendar. Right panel on wider screens, bottom sheet on phones.
 */
export function AskSam({ races }: { races: SamRace[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { maxWidth } = useLayout();
  const phone = maxWidth("s");
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The dev pose sheet shows Sam on its own.
  if (pathname.endsWith("/mascot")) return null;

  const thinking = turns.some((turn) => !turn.answer);
  const ask = (question: SamQuestion) => {
    if (thinking) return;
    const id = nextId.current++;
    setTurns((all) => [...all, { id, question, answer: null }]);
    timer.current = setTimeout(() => {
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, answer: answer(question, races) } : turn)));
    }, THINK_MS);
  };

  const questionTags = (question: SamQuestion) => (
    <Tag
      key={question}
      size="l"
      interactive
      label={t.sam.questions[question]}
      onClick={() => ask(question)}
      style={{ whiteSpace: "nowrap" }}
    />
  );

  return (
    <>
      {!open && (
        <Row position="fixed" bottom="24" right="24" zIndex={9} s={{ bottom: "16", right: "16" }}>
          <Button
            variant="secondary"
            size="l"
            data-border="rounded"
            aria-label={t.sam.ask}
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
            style={{ height: "auto", padding: "var(--static-space-8) var(--static-space-20) var(--static-space-8) var(--static-space-12)", overflow: "visible", boxShadow: "var(--shadow-l)" }}
          >
            <Row gap="8" vertical="center">
              <Sam size={36} mood="happy" shadow={false} aria-label="" />
              <Text textVariant="label-strong-m">{t.sam.ask}</Text>
            </Row>
          </Button>
        </Row>
      )}

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side={phone ? "bottom" : "right"}
        size={phone ? "l" : "s"}
        title={
          <Row gap="12" vertical="center">
            <Sam size={40} state={thinking ? "thinking" : "idle"} aria-label="" />
            {t.sam.title}
          </Row>
        }
        aria-label={t.sam.title}
        footer={
          turns.length > 0 ? (
            <Column gap="8" fillWidth>
              <Text textVariant="label-default-s" onBackground="neutral-weak">
                {t.sam.askMore}
              </Text>
              <Row gap="8" overflowX="auto" paddingBottom="4" scrollbar="minimal" fillWidth>
                {Object.values(samGroups).flat().map(questionTags)}
              </Row>
            </Column>
          ) : undefined
        }
      >
        {turns.length === 0 ? (
          // The welcome: Sam's face, one question, and the questions grouped.
          <Column gap="24" paddingY="8">
            <Column horizontal="center" gap="12" align="center">
              <Sam size="l" mood="happy" poke aria-label="" />
              <Text textVariant="heading-strong-m">{t.sam.hello}</Text>
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {t.sam.helloText}
              </Text>
            </Column>
            {(Object.keys(samGroups) as SamGroup[]).map((group) => (
              <Column key={group} gap="8">
                <Text textVariant="label-default-s" onBackground="neutral-weak">
                  {t.sam.groups[group]}
                </Text>
                <Row gap="8" wrap>
                  {samGroups[group].map(questionTags)}
                </Row>
              </Column>
            ))}
          </Column>
        ) : (
          <ChatMessageList aria-label={t.sam.title} gap="16" paddingY="8">
            {turns.map((turn) => [
              <ChatMessage key={`${turn.id}-q`} from="self">
                {t.sam.questions[turn.question]}
              </ChatMessage>,
              turn.answer ? (
                <ChatMessage key={`${turn.id}-a`} from="other" variant="plain">
                  <Reply answer={turn.answer} question={turn.question} onLeave={() => setOpen(false)} />
                </ChatMessage>
              ) : (
                <TypingIndicator key={`${turn.id}-a`} aria-label={t.sam.looking} />
              ),
            ])}
          </ChatMessageList>
        )}
      </Drawer>
    </>
  );
}

/** Sam's answer: one line, up to five races, and the way into the full calendar. */
function Reply({ answer: a, question, onLeave }: { answer: SamAnswer; question: SamQuestion; onLeave: () => void }) {
  const { lang, t } = useI18n();
  if (a.total === 0) return <Text textVariant="body-default-m">{t.sam.none}</Text>;
  return (
    <Column gap="12" fillWidth>
      <Text textVariant="body-default-m">{plural(lang, a.total, t.sam.replies[question])}</Text>
      <Column background="surface" border radius="l" fillWidth>
        {a.races.map((race, i) => {
          const km = race.distances[0]?.distance_km;
          return (
            <Column key={race.id} paddingX="16" paddingY="12" gap="4" borderTop={i > 0 ? "neutral-alpha-weak" : undefined}>
              <SmartLink href={localePath(lang, `/races/${race.slug}`)} onClick={onLeave}>
                <Text textVariant="label-strong-m">{race.name}</Text>
              </SmartLink>
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {[
                  formatDates(race, lang, false, true),
                  place(race, lang),
                  km ? formatKm(km, lang) : null,
                  question === "topItra" && race.itra_points ? fill(t.sam.points, { n: race.itra_points }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </Column>
          );
        })}
      </Column>
      {a.total > a.races.length || a.calendarQuery ? (
        <Row>
          <Button
            size="s"
            variant="secondary"
            suffixIcon="arrowRight"
            href={`${localePath(lang, "/")}${a.calendarQuery ? `?${a.calendarQuery}` : ""}#${ALL_RACES_ID}`}
            onClick={onLeave}
          >
            {plural(lang, a.total, t.sam.showAll)}
          </Button>
        </Row>
      ) : null}
    </Column>
  );
}
