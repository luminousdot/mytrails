"use client";

import { Button, Text } from "@once-ui-system/core";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";

export function RegistrationCTA({ race, map = false, compact = false }: { race: Race; map?: boolean; compact?: boolean }) {
  const { lang, t } = useI18n();
  if (race.registration_mode === "unannounced") {
    return <Text textVariant="label-default-s" onBackground="neutral-weak">{t.registration.unannounced}</Text>;
  }
  const href = race.registration
    ? localePath(lang, `/races/${race.slug}/registration`)
    : race.registration_url ?? (map ? race.website : undefined);
  if (!href) return null;
  return (
    <Button fillWidth={compact} size={compact ? "s" : map ? "m" : undefined} suffixIcon={race.registration ? "chevronRight" : "arrowUpRight"} href={href}>
      {map ? t.raceHeader.signUp : t.race.register}
    </Button>
  );
}
