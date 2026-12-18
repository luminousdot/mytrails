import { Column, Heading, Text } from "@once-ui-system/core";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { NotCoach } from "@/components/coaching/NotCoach";
import { localePath } from "@/i18n";
import { pageLang } from "@/i18n/server";
import { getAccess, isPersonId } from "@/lib/coaching/access";
import type { Db } from "@/lib/coaching/library";
import { getAthlete, type Athlete } from "@/lib/coaching/people";

export type Params = Promise<{ lang: string; id: string }>;

/**
 * The checks every page about one runner shares: coaching on, signed in (else to sign-in
 * and back to `page`), a coach, and this runner one of theirs right now. Either the page
 * to show instead, or what the page needs. Call it inside Suspense.
 */
export async function openAthlete(params: Params, page = ""):
  Promise<{ show: ReactNode } | { db: Db; coachId: string; athlete: Athlete }> {
  await connection();
  const { lang, t } = await pageLang(params);
  const raw = (await params).id;
  const id = raw.includes("%") ? decodeURIComponent(raw) : raw;
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out")
    redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, `/coach/athletes/${encodeURIComponent(id)}${page}`))}`);
  if (!access.coach) return { show: <NotCoach /> };
  const athlete = isPersonId(id) ? await getAthlete(access.db, access.userId, id) : null;
  if (!athlete)
    return {
      show: (
        <Column fillWidth gap="12" paddingY="40">
          <Heading as="h1" textVariant="heading-strong-l">{t.coaching.board.notFound.title}</Heading>
          <Text textVariant="body-default-m" onBackground="neutral-medium">{t.coaching.board.notFound.text}</Text>
        </Column>
      ),
    };
  return { db: access.db, coachId: access.userId, athlete };
}
