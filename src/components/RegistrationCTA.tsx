"use client";

import { Button, Text } from "@once-ui-system/core";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";

export function RegistrationCTA({ race, map = false, compact = false }: { race: Race; map?: boolean; compact?: boolean }) {
  const { lang, t } = useI18n();
  // A finished race takes no more sign-ups: show no call to action at all.
  const today = new Date().toISOString().slice(0, 10);
  if ((race.date_end ?? race.date_start) < today) return null;
  if (race.registration_mode === "unannounced") {
    return <Text textVariant="label-default-s" onBackground="neutral-weak">{t.registration.unannounced}</Text>;
  }
  const signUpUrl = race.registration ? localePath(lang, `/races/${race.slug}/registration`) : race.registration_url;
  // The map header falls back to the race website, labelled as such rather than as a sign-up.
  const href = signUpUrl ?? (map ? race.website : undefined);
  if (!href) return null;
  const label = !signUpUrl ? t.race.website : map ? t.raceHeader.signUp : t.race.register;
  return (
    <Button fillWidth={compact} size={compact || map ? "m" : undefined} suffixIcon={race.registration ? "chevronRight" : "arrowUpRight"} href={href}>
      {label}
    </Button>
  );
}
