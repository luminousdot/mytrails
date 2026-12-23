"use client";

import {
  Avatar, Background, Button, ChatComposer, ChatMessage, ChatMessageList, Column, Drawer, Heading, IconButton, Row, SmartLink, Text,
  TypingIndicator, useLayout,
} from "@once-ui-system/core";
import { useState, useSyncExternalStore } from "react";
import { fill, localePath, plural } from "../../i18n";
import { COACH_QUESTIONS, RUNNER_QUESTIONS, daysFor, daysUntil, lastWeeks, latestNotes, matchQuestion, weekFrom, type Question } from "../../lib/coaching/assistant";
import { addDays, mondayOf, todayIn, type Planned } from "../../lib/coaching/days";
import { fold } from "../../lib/race-utils";
import { loadPlan } from "./api";
import { dayText } from "./boardKit";
import { initials, useAssistant, type MenuAthlete } from "./CoachShell";
import { Pill } from "./Pill";
import { useWords } from "./useWords";

type Answer = { text: string; rows?: { label: string; value: string; href?: string }[]; foot?: string };
type Turn = { id: string; text: string; answer: Answer | null };

// A beat of "thinking", so an answer reads as a reply and not a jump.
const THINK_MS = 500;
const HOME = "home";
const noChange = () => () => {};

/**
 * The assistant on the right of every coach screen. A demo: it answers a few questions
 * from the runners' real plans, without AI, and says so. Beside the page on a wide
 * screen, a drawer on a smaller one. Each runner has their own conversation.
 */
export function Assistant({ athletes }: { athletes: MenuAthlete[] }) {
  const { c } = useWords();
  const assistant = useAssistant();
  const { runnerId, expanded, close } = assistant;
  // This part arrives after the frame, so the coach may have opened or closed it already.
  // Its first render still has to match the server's: open beside a runner, otherwise closed.
  const ready = useSyncExternalStore(noChange, () => true, () => false);
  const docked = ready ? assistant.docked : runnerId !== null;
  const drawer = ready && assistant.drawer;
  const { maxWidth } = useLayout();
  const [chats, setChats] = useState<Record<string, Turn[]>>({});
  const answer = useAnswers(athletes);
  const runner = athletes.find((a) => a.id === runnerId) ?? null;
  const key = runner?.id ?? HOME;

  const ask = async (text: string, question: Question | null) => {
    const id = crypto.randomUUID();
    setChats((all) => ({ ...all, [key]: [...(all[key] ?? []), { id, text, answer: null }] }));
    const [reply] = await Promise.all([answer(question, runner), new Promise((done) => setTimeout(done, THINK_MS))]);
    setChats((all) => ({ ...all, [key]: (all[key] ?? []).map((turn) => (turn.id === id ? { ...turn, answer: reply } : turn)) }));
  };
  const chat = (
    <Chat key={key} runner={runner} turns={chats[key] ?? []} ask={ask} onNew={() => setChats((all) => ({ ...all, [key]: [] }))} />
  );
  return (
    <>
      {docked && (
        <Column as="aside" aria-label={c.assistant.title} fillHeight background="surface" radius="l" overflow="hidden" position="relative"
          l={{ hide: true }} style={expanded ? { flex: 1, minWidth: 0 } : { flex: "0 0 25rem" }}>
          {chat}
        </Column>
      )}
      <Drawer open={drawer && maxWidth("l")} onClose={close} side={maxWidth("s") ? "bottom" : "right"} size={maxWidth("s") ? "full" : "s"}
        aria-label={c.assistant.title} showClose={false} flush>
        <Column fill position="relative" overflow="hidden">{chat}</Column>
      </Drawer>
    </>
  );
}

function Chat({ runner, turns, ask, onNew }: { runner: MenuAthlete | null; turns: Turn[]; ask: (text: string, question: Question | null) => void; onNew: () => void }) {
  const { c } = useWords();
  const a = c.assistant;
  const { expanded, setExpanded, close, leave } = useAssistant();
  const thinking = turns.some((turn) => !turn.answer);
  const questions = (runner ? RUNNER_QUESTIONS : COACH_QUESTIONS).map((q) => (
    <Pill key={q} size="l" interactive label={a.questions[q]} onClick={() => { if (!thinking) ask(a.questions[q], q); }}
      style={{ whiteSpace: "nowrap" }} />
  ));
  return (
    <>
      <Background position="absolute" top="0" left="0" fill pointerEvents="none" aria-hidden
        mask={{ x: 70, y: 0, radius: "32rem" }}
        gradient={{ display: true, colorStart: "brand-alpha-strong", colorEnd: "static-transparent", x: 70, y: 0, width: 140, height: 60, opacity: 60 }}
        dots={{ display: true, color: "brand-alpha-strong", size: "16", opacity: 50 }} />
      <Column fill position="relative" minHeight={0}>
        <Column paddingX="20" paddingTop="16" paddingBottom="12" gap="12">
          <Row vertical="center" horizontal="between" gap="8">
            <Row gap="8" vertical="center">
              <Heading as="h2" textVariant="heading-strong-l">{a.title}</Heading>
              <Pill size="s" label={a.demo} />
            </Row>
            <Row gap="4">
              <IconButton icon="plus" variant="tertiary" size="m" aria-label={a.newChat} tooltip={a.newChat} disabled={!turns.length || thinking} onClick={onNew} />
              <Row l={{ hide: true }}>
                <IconButton icon={expanded ? "minimize" : "maximize"} variant="tertiary" size="m" aria-label={expanded ? a.shrink : a.expand}
                  tooltip={expanded ? a.shrink : a.expand} onClick={() => setExpanded(!expanded)} />
              </Row>
              <IconButton icon="close" variant="tertiary" size="m" aria-label={a.close} tooltip={a.close} onClick={close} />
            </Row>
          </Row>
          {runner && (
            <Row fitWidth gap="8" vertical="center" background="neutral-alpha-weak" radius="m" paddingLeft="4" paddingRight="12" paddingY="4">
              <Avatar size="xs" value={initials(runner.name)} aria-hidden />
              <Text textVariant="label-default-s">{runner.name}</Text>
            </Row>
          )}
        </Column>
        <Column flex={1} minHeight={0} fillWidth horizontal="center">
          <Column fill maxWidth="s" minHeight={0}>
            {turns.length === 0 ? (
              <Column fill overflowY="auto" vertical="end" gap="16" paddingX="20" paddingY="16">
                <Column gap="4">
                  <Text textVariant="heading-strong-s">{runner ? fill(a.hello, { runner: runner.name }) : a.helloAll}</Text>
                  <Text textVariant="body-default-s" onBackground="neutral-medium">{a.about}</Text>
                </Column>
                <Row gap="8" wrap>{questions}</Row>
              </Column>
            ) : (
              <>
                <ChatMessageList aria-label={a.title} flex={1} minHeight={0} gap="16" paddingX="20" paddingY="16">
                  {turns.map((turn) => [
                    <ChatMessage key={`${turn.id}-q`} from="self">{turn.text}</ChatMessage>,
                    turn.answer ? (
                      <ChatMessage key={`${turn.id}-a`} from="other" variant="plain"><Reply answer={turn.answer} onLeave={leave} /></ChatMessage>
                    ) : (
                      <TypingIndicator key={`${turn.id}-a`} aria-label={a.looking} />
                    ),
                  ])}
                </ChatMessageList>
                <Row gap="8" overflowX="auto" paddingX="20" paddingBottom="8" scrollbar="minimal" fillWidth>{questions}</Row>
              </>
            )}
            <Column paddingX="12" paddingBottom="12" fillWidth>
              <ChatComposer aria-label={a.placeholder} placeholder={a.placeholder} sendLabel={a.send} sendIcon="arrowUp" maxLength={500} loading={thinking}
                onSend={({ text }) => { if (text.trim()) ask(text.trim(), matchQuestion(fold(text), !!runner)); }} />
            </Column>
          </Column>
        </Column>
      </Column>
    </>
  );
}

function Reply({ answer, onLeave }: { answer: Answer; onLeave: () => void }) {
  return (
    <Column gap="12" fillWidth>
      <Text textVariant="body-default-m">{answer.text}</Text>
      {!!answer.rows?.length && (
        <Column fillWidth gap="12" padding="16" radius="l" background="neutral-alpha-weak">
          {answer.rows.map((row, i) => (
            <Column key={i} gap="2" fillWidth>
              {row.href
                ? <SmartLink href={row.href} onClick={onLeave}><Text textVariant="label-strong-s">{row.label}</Text></SmartLink>
                : <Text textVariant="label-strong-s">{row.label}</Text>}
              <Text textVariant="body-default-s" onBackground="neutral-medium">{row.value}</Text>
            </Column>
          ))}
        </Column>
      )}
      {answer.foot && <Text textVariant="body-default-s" onBackground="neutral-medium">{answer.foot}</Text>}
    </Column>
  );
}

/** Answers a question from what the app knows, in the page's language. */
function useAnswers(athletes: MenuAthlete[]) {
  const w = useWords();
  const { lang, c } = w;
  const a = c.assistant;
  const short = (day: string) => dayText(day, lang, { weekday: "short", day: "numeric", month: "short" });
  const date = (day: string) => dayText(day, lang, { day: "numeric", month: "short" });
  const sum = (items: Parameters<typeof w.total>[0]) => [w.total(items), w.climb(items)].filter(Boolean).join(" · ");
  const plan = async (id: string, days: { from: string; to: string }): Promise<Planned[] | null> => {
    const r = await loadPlan(id, days.from, days.to);
    return r.status === 200 ? r.data.plan ?? null : null;
  };
  const raceIn = (day: string, today: string) => {
    const n = daysUntil(day, today);
    return n === 0 ? a.today : plural(lang, n, a.inDays);
  };

  return async (question: Question | null, runner: MenuAthlete | null): Promise<Answer> => {
    if (!question) return { text: a.unknown };
    const today = todayIn(new Date());
    const next = addDays(mondayOf(today), 7);

    if (question === "races") {
      const racing = athletes.flatMap((x) => (x.race ? [{ ...x, race: x.race }] : [])).sort((x, y) => x.race.day.localeCompare(y.race.day));
      return racing.length
        ? { text: a.racesText, rows: racing.map((x) => ({ label: x.name, value: `${x.race.name} · ${date(x.race.day)} · ${raceIn(x.race.day, today)}`, href: page(lang, x.id) })) }
        : { text: a.noRaces };
    }
    if (question === "plans") {
      if (!athletes.length) return { text: c.menu.none };
      const plans = await Promise.all(athletes.map((x) => plan(x.id, daysFor("plans", today)!)));
      if (plans.some((p) => !p)) return { text: a.failed };
      const open = athletes.flatMap((x, i) => {
        const week = weekFrom(plans[i]!, next);
        const value = !week.workouts.length ? a.nothing : week.drafts ? plural(lang, week.drafts, a.drafts) : null;
        return value ? [{ label: x.name, value, href: page(lang, x.id) }] : [];
      });
      return open.length ? { text: a.plansText, rows: open } : { text: a.plansReady };
    }
    if (!runner) return { text: a.unknown };
    if (question === "race") {
      const race = runner.race;
      return race ? { text: `${race.name}, ${raceIn(race.day, today)}.`, rows: [{ label: date(race.day), value: raceSize(race, c.words.climb) }] } : { text: a.noRace };
    }

    const entries = await plan(runner.id, daysFor(question, today)!);
    if (!entries) return { text: a.failed };
    if (question === "notes") {
      const notes = latestNotes(entries);
      return notes.length
        ? { text: a.notesText, rows: notes.map(({ day, note }) => ({ label: note.title || date(day), value: [note.title && date(day), note.text].filter(Boolean).join(" · ") })) }
        : { text: a.noNotes };
    }
    if (question === "load") {
      const weeks = lastWeeks(entries, today);
      if (weeks.every((x) => !x.workouts.length)) return { text: a.noLoad };
      return {
        text: a.loadText,
        rows: weeks.map((x) => ({
          label: `${date(x.monday)} – ${date(addDays(x.monday, 6))}`,
          value: x.workouts.length ? `${plural(lang, x.workouts.length, a.workouts)} · ${sum(x.items)}` : a.nothing,
        })),
        foot: a.loadFoot,
      };
    }
    const week = weekFrom(entries, question === "next" ? next : mondayOf(today));
    if (!week.workouts.length) return { text: question === "next" ? a.nextEmpty : a.weekEmpty };
    return {
      text: `${question === "next" ? a.nextText : a.weekText} ${plural(lang, week.workouts.length, a.workouts)}, ${sum(week.items)}.`,
      rows: week.workouts.map((p) => ({ label: p.workout!.name, value: `${short(p.day)} · ${sum(p.workout!.items)}` })),
      foot: week.drafts ? `${plural(lang, week.drafts, a.drafts)}.` : undefined,
    };
  };
}

const page = (lang: Parameters<typeof localePath>[0], id: string) => localePath(lang, `/coach/athletes/${encodeURIComponent(id)}`);
const raceSize = (race: { km: number; climb: number | null }, climb: string) => [`${race.km} km`, race.climb ? fill(climb, { n: race.climb }) : ""].filter(Boolean).join(" · ");
