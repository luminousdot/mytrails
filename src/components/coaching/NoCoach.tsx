"use client";

import { Column, EmptyState, Heading } from "@once-ui-system/core";
import { useI18n } from "../../i18n/I18nProvider";

/** Messages for a runner whose coaching has ended. */
export function NoCoach() {
  const { t } = useI18n();
  return (
    <Column maxWidth="s" gap="16">
      <Heading as="h1" textVariant="heading-strong-l">{t.coaching.messages.title}</Heading>
      <EmptyState icon="chat" title={t.coaching.runner.settings.noCoach} paddingY="40" />
    </Column>
  );
}
