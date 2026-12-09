"use client";

import { Button, Column, EmptyState, Heading, SmartLink, Text } from "@once-ui-system/core";
import { useMemo } from "react";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { authClient } from "../lib/auth/client";
import { daysUntil } from "../lib/race-utils";
import { useSavedRaces } from "../lib/saved-races";
import type { Race } from "../lib/types";
import { ALL_RACES_ID } from "../lib/anchors";
import { RaceList } from "./RaceList";
import { Summi } from "./Summi";

/** The races a runner saved: coming up first, then the ones already run. */
export function MyRaces({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const m = t.myRaces;
  const { ids } = useSavedRaces();
  const { data: session } = authClient.useSession();
  const { upcoming, past } = useMemo(() => {
    const saved = races.filter((r) => ids.includes(r.id));
    return {
      upcoming: saved.filter((r) => daysUntil(r.date_end ?? r.date_start) >= 0),
      past: saved.filter((r) => daysUntil(r.date_end ?? r.date_start) < 0).reverse(),
    };
  }, [races, ids]);

  if (upcoming.length + past.length === 0) {
    return (
      <Column background="surface" border radius="l" padding="40">
        <EmptyState
          visual={<Summi size="l" />}
          title={m.emptyTitle}
          description={m.emptyText}
          action={<Button href={`${localePath(lang, "/")}#${ALL_RACES_ID}`}>{m.browse}</Button>}
        />
      </Column>
    );
  }

  return (
    <Column gap="40" fillWidth>
      {!session && (
        <Text textVariant="body-default-s" onBackground="neutral-weak">
          {m.signInNote}{" "}
          <SmartLink href={`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/my-races"))}`}>{m.signIn}</SmartLink>
        </Text>
      )}
      {upcoming.length > 0 && (
        <Column gap="16" fillWidth>
          <Heading as="h2" textVariant="heading-strong-l">
            {m.upcoming}
          </Heading>
          <RaceList races={upcoming} paginated={upcoming.length > 10} />
        </Column>
      )}
      {past.length > 0 && (
        <Column gap="16" fillWidth>
          <Heading as="h2" textVariant="heading-strong-l">
            {m.past}
          </Heading>
          <RaceList races={past} paginated={past.length > 10} />
        </Column>
      )}
    </Column>
  );
}
