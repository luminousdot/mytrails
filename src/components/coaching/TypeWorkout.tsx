"use client";

import { Button, Column, Heading, Row, Text, Textarea } from "@once-ui-system/core";
import { MAX_TEXT } from "../../lib/coaching/limits";
import { Live } from "./Live";
import { Note } from "./Note";
import type { Typing } from "./useTyping";
import { useWords } from "./useWords";

/**
 * Type a workout and it lands in the library. The text stays here until it does.
 * `off` when the server has no model key: then only building it step by step is offered.
 */
export function TypeWorkout({ typing, text, onText, onManual, off = false }: {
  typing: Typing;
  text: string;
  onText: (text: string) => void;
  onManual: () => void;
  off?: boolean;
}) {
  const { c } = useWords();
  const t = c.typing;
  const { busy, problem, send } = typing;
  if (off)
    return (
      <Column fillWidth gap="16">
        <Heading as="h2" textVariant="heading-strong-l">{t.title}</Heading>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{t.offText}</Text>
        <Row><Button prefixIcon="plus" onClick={onManual}>{t.manual}</Button></Row>
      </Column>
    );
  return (
    <Column as="form" fillWidth gap="16" onSubmit={(e) => { e.preventDefault(); send(text); }}>
      <Heading as="h2" textVariant="heading-strong-l">{t.title}</Heading>
      <Textarea id="typed-workout" label={t.label} placeholder={t.placeholder} lines={{ min: 4, max: 12 }} resize="none" maxLength={MAX_TEXT}
        value={text} onValueChange={onText} readOnly={busy}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(text); } }} />
      <Text textVariant="body-default-s" onBackground="neutral-medium">{t.privacy}</Text>
      <Row gap="8" vertical="center" wrap>
        <Button type="submit" loading={busy} disabled={busy || !text.trim()}>{busy ? t.sending : t.send}</Button>
        <Button type="button" variant="tertiary" disabled={busy} onClick={onManual}>{t.manual}</Button>
      </Row>
      <Live>
        {problem?.kind === "unclear" && <Note icon="help">{problem.question} {t.unclear}</Note>}
        {problem?.kind === "failed" && <Note icon="refresh" action={<Button type="submit" size="s" variant="secondary">{t.retry}</Button>}>{t.failed}</Note>}
        {problem?.kind === "unknown" && <Note icon="refresh" action={<Button type="submit" size="s" variant="secondary">{t.retry}</Button>}>{t.unknown}</Note>}
        {problem?.kind === "limit" && <Note icon="info">{t.limit}</Note>}
        {problem?.kind === "signedOut" && <Note icon="info">{t.signedOut}</Note>}
      </Live>
    </Column>
  );
}
