"use client";

import { Button, Text } from "@once-ui-system/core";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";

export function RegistrationCTA({ race, compact = false }: { race: Race; compact?: boolean }) {
  const { lang, t } = useI18n();
  // A finished race takes no more sign-ups: show no call to action at all.
  const today = new Date().toISOString().slice(0, 10);
  if ((race.date_end ?? race.date_start) < today) return null;
  if (race.registration_mode === "unannounced") {
    return <Text textVariant="label-default-s" onBackground="neutral-weak">{t.registration.unannounced}</Text>;
  }
  const href = race.registration ? localePath(lang, `/races/${race.slug}/registration`) : race.registration_url;
  if (!href) return null;
  return (
    <Button fillWidth={compact} size={compact ? "m" : undefined} suffixIcon={race.registration ? "chevronRight" : "arrowUpRight"} href={href}>
      {t.race.register}
    </Button>
  );
}
