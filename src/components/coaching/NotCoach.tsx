"use client";

import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";

/** Signed in, but neither a coach nor anyone's athlete. */
export function NotCoach() {
  const { lang, t } = useI18n();
  const g = t.coaching.guest;
  return (
    <Column maxWidth="s" gap="16" paddingY="40">
      <Heading as="h1" textVariant="display-strong-s">{g.title}</Heading>
      <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">{g.text}</Text>
      <Row><Button href={localePath(lang, "/")} variant="secondary">{g.back}</Button></Row>
    </Column>
  );
}
