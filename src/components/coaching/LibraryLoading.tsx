"use client";

import { Column, Heading, Row, Skeleton } from "@once-ui-system/core";
import { useI18n } from "../../i18n/I18nProvider";

export function LibraryLoading() {
  const { t } = useI18n();
  return (
    <>
      <Heading as="h1" textVariant="display-strong-s">{t.coaching.title}</Heading>
      <Row fillWidth gap="24" vertical="start" m={{ direction: "column-reverse" }} aria-hidden>
        <Column flex={5} fillWidth gap="12">{[0, 1, 2, 3].map((i) => <Skeleton key={i} shape="block" height="80" />)}</Column>
        <Column flex={7} fillWidth><Skeleton shape="block" height="320px" /></Column>
      </Row>
    </>
  );
}
