import { Column, Heading, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Board } from "@/components/coaching/Board";
import { NotCoach } from "@/components/coaching/NotCoach";
import { localePath } from "@/i18n";
import { pageLang } from "@/i18n/server";
import { coachingEnabled, getAccess, isPersonId } from "@/lib/coaching/access";
import { followListing, monthGrid, todayIn } from "@/lib/coaching/days";
import { listWorkouts } from "@/lib/coaching/library";
import { getAthlete, listRaces } from "@/lib/coaching/people";
import { listPlan } from "@/lib/coaching/plan";
import { getListedRace } from "@/lib/races";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.board.label, robots: { index: false, follow: false } };
}

export default async function AthletePage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return (
    <Suspense fallback={null}>
      <AthleteBoard params={params} />
    </Suspense>
  );
}

async function AthleteBoard({ params }: { params: Props["params"] }) {
  await connection();
  const { lang, t } = await pageLang(params);
  const raw = (await params).id;
  const id = raw.includes("%") ? decodeURIComponent(raw) : raw;
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out")
    redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, `/coach/athletes/${encodeURIComponent(id)}`))}`);
  if (!access.coach) return <NotCoach />;
  const athlete = isPersonId(id) ? await getAthlete(access.db, access.userId, id) : null;
  if (!athlete)
    return (
      <Column fillWidth gap="12" paddingY="40">
        <Heading as="h1" textVariant="heading-strong-l">{t.coaching.board.notFound.title}</Heading>
        <Text textVariant="body-default-m" onBackground="neutral-medium">{t.coaching.board.notFound.text}</Text>
      </Column>
    );
  const today = todayIn(new Date());
  const grid = monthGrid(today);
  const who = { coachId: access.userId, athleteId: id };
  const [plan, races, workouts] = await Promise.all([
    listPlan(access.db, who, grid.from, grid.to),
    listRaces(access.db, who),
    listWorkouts(access.db, access.userId),
  ]);
  // Races from mytrail.run show on the calendar's current date.
  const saved = races ?? [];
  const listed = new Map(await Promise.all(saved.filter((r) => r.raceId).map(async (r) =>
    [r.raceId!, (await getListedRace(r.raceId!))?.date_start ?? null] as const)));
  const shown = followListing(saved, (raceId) => listed.get(raceId)).sort((a, b) => a.day.localeCompare(b.day));
  return (
    <Board key={id} athleteId={id} name={athlete.profile.name} today={today} plan={plan ?? []} races={shown} workouts={workouts} />
  );
}
