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
import { answer, summiGroups, type SummiAnswer, type SummiGroup, type SummiQuestion, type SummiRace } from "../lib/ask-summi";
import { formatDates, formatKm, place } from "../lib/race-utils";
import { ALL_RACES_ID } from "./HomeSections";
import { Summi } from "./Summi";

type Turn = { id: number; question: SummiQuestion; answer: SummiAnswer | null };

// A beat of "thinking" so the answer reads as Summi's reply, not a jump.
const THINK_MS = 600;

/**
 * Ask Summi: a floating button with Summi's face that opens a panel of questions.
 * Each question is a saved filter (lib/ask-summi.ts), so every answer is real
 * races from the calendar. Right panel on wider screens, bottom sheet on phones.
 */
const OPEN_EVENT = "mytrails:ask-summi";

/** Opens the Ask Summi panel from anywhere on the page. */
export function openAskSummi() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function AskSummi({ races }: { races: SummiRace[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { maxWidth } = useLayout();
  const phone = maxWidth("s");
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);
  // On a race map the right panel holds the button, so the floating one stays phone-only.
  const inPanel = pathname.endsWith("/map") && !phone;

  // The dev pose sheet shows Summi on its own.
  if (pathname.endsWith("/mascot")) return null;

  const thinking = turns.some((turn) => !turn.answer);
  const ask = (question: SummiQuestion) => {
    if (thinking) return;
    const id = nextId.current++;
    setTurns((all) => [...all, { id, question, answer: null }]);
    timer.current = setTimeout(() => {
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, answer: answer(question, races) } : turn)));
    }, THINK_MS);
  };

  const questionTags = (question: SummiQuestion) => (
    <Tag
      key={question}
      size="l"
      interactive
      label={t.summi.questions[question]}
      onClick={() => ask(question)}
      style={{ whiteSpace: "nowrap" }}
    />
  );

  return (
    <>
      {!open && !inPanel && (
        <Row position="fixed" bottom="24" right="24" zIndex={9} s={{ bottom: "16", right: "16" }}>
          <Button
            variant="secondary"
            size="l"
            data-border="rounded"
            aria-label={t.summi.ask}
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
            style={{ height: "auto", padding: "var(--static-space-8) var(--static-space-20) var(--static-space-8) var(--static-space-12)", overflow: "visible", boxShadow: "var(--shadow-l)" }}
          >
            <Row gap="8" vertical="center">
              <Summi size={36} mood="happy" shadow={false} aria-label="" />
              <Text textVariant="label-strong-m">{t.summi.ask}</Text>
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
            <Summi size={40} state={thinking ? "thinking" : "idle"} aria-label="" />
            {t.summi.title}
          </Row>
        }
        aria-label={t.summi.title}
        footer={
          turns.length > 0 ? (
            <Column gap="8" fillWidth>
              <Text textVariant="label-default-s" onBackground="neutral-weak">
                {t.summi.askMore}
              </Text>
              <Row gap="8" overflowX="auto" paddingBottom="4" scrollbar="minimal" fillWidth>
                {Object.values(summiGroups).flat().map(questionTags)}
              </Row>
            </Column>
          ) : undefined
        }
      >
        {turns.length === 0 ? (
          // The welcome: Summi's face, one question, and the questions grouped.
          <Column gap="24" paddingY="8">
            <Column horizontal="center" gap="12" align="center">
              <Summi size="l" mood="happy" poke aria-label="" />
              <Text textVariant="heading-strong-m">{t.summi.hello}</Text>
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {t.summi.helloText}
              </Text>
            </Column>
            {(Object.keys(summiGroups) as SummiGroup[]).map((group) => (
              <Column key={group} gap="8">
                <Text textVariant="label-default-s" onBackground="neutral-weak">
                  {t.summi.groups[group]}
                </Text>
                <Row gap="8" wrap>
                  {summiGroups[group].map(questionTags)}
                </Row>
              </Column>
            ))}
          </Column>
        ) : (
          <ChatMessageList aria-label={t.summi.title} gap="16" paddingY="8">
            {turns.map((turn) => [
              <ChatMessage key={`${turn.id}-q`} from="self">
                {t.summi.questions[turn.question]}
              </ChatMessage>,
              turn.answer ? (
                <ChatMessage key={`${turn.id}-a`} from="other" variant="plain">
                  <Reply answer={turn.answer} question={turn.question} onLeave={() => setOpen(false)} />
                </ChatMessage>
              ) : (
                <TypingIndicator key={`${turn.id}-a`} aria-label={t.summi.looking} />
              ),
            ])}
          </ChatMessageList>
        )}
      </Drawer>
    </>
  );
}

/** Summi's answer: one line, up to five races, and the way into the full calendar. */
function Reply({ answer: a, question, onLeave }: { answer: SummiAnswer; question: SummiQuestion; onLeave: () => void }) {
  const { lang, t } = useI18n();
  if (a.total === 0) return <Text textVariant="body-default-m">{t.summi.none}</Text>;
  return (
    <Column gap="12" fillWidth>
      <Text textVariant="body-default-m">{plural(lang, a.total, t.summi.replies[question])}</Text>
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
                  question === "topItra" && race.itra_points ? fill(t.summi.points, { n: race.itra_points }) : null,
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
            {plural(lang, a.total, t.summi.showAll)}
          </Button>
        </Row>
      ) : null}
    </Column>
  );
}
