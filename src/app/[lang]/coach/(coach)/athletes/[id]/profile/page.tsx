import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AthleteProfile } from "@/components/coaching/AthleteProfile";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { withListedDates } from "@/lib/coaching/listed";
import { listRaces } from "@/lib/coaching/people";
import { openAthlete, type Params } from "../gate";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.athleteProfile.label, robots: { index: false, follow: false } };
}

export default async function ProfilePage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return (
    <Suspense fallback={null}>
      <Profile params={params} />
    </Suspense>
  );
}

/** The runner's answers, races and consents, for their coach only, while coaching lasts. */
async function Profile({ params }: Props) {
  const open = await openAthlete(params, "/profile");
  if ("show" in open) return open.show;
  const { db, coachId, athlete } = open;
  const races = await withListedDates((await listRaces(db, { coachId, athleteId: athlete.id })) ?? []);
  return <AthleteProfile profile={athlete.profile} races={races} since={athlete.since} demo={athlete.demo} ai={athlete.ai} />;
}
