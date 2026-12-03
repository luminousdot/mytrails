"use client";

import { Button, Column, EmptyState } from "@once-ui-system/core";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { Summi } from "../../components/Summi";

export default function NotFound() {
  const { lang, t } = useI18n();
  return (
    <Column as="main" fillWidth horizontal="center" paddingX="24" paddingY="104">
      <EmptyState
        visual={<Summi size="l" mood="confused" />}
        title={t.states.notFoundTitle}
        description={t.states.notFoundText}
        action={<Button href={localePath(lang, "/")}>{t.states.seeAll}</Button>}
      />
    </Column>
  );
}
