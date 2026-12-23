"use client";

import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";

/** The runner's side for a coach nobody has coached yet. */
export function NoPlan() {
  const { lang, t } = useI18n();
  const r = t.coaching.runner;
  return (
    <Column fillWidth gap="16">
      <Heading as="h1" textVariant="display-strong-s">{r.title}</Heading>
      <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">{r.noPlan}</Text>
      <Row><Button href={localePath(lang, "/coach/athletes")} variant="secondary">{r.toCoach}</Button></Row>
    </Column>
  );
}
