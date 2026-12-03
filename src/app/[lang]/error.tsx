"use client";

import { Button, Column, EmptyState } from "@once-ui-system/core";
import { Vrh } from "../../components/Vrh";
import { useI18n } from "../../i18n/I18nProvider";

export default function RacesError({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <Column as="main" fillWidth horizontal="center" paddingX="24" paddingY="104">
      <EmptyState
        visual={<Vrh size="l" mood="sad" />}
        title={t.states.errorTitle}
        description={t.states.errorText}
        action={
          <Button variant="secondary" prefixIcon="refresh" onClick={reset}>
            {t.common.retry}
          </Button>
        }
      />
    </Column>
  );
}
