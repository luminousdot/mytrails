import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AthleteProfile } from "@/components/coaching/AthleteProfile";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { addDays, todayIn } from "@/lib/coaching/days";
import { withListedDates } from "@/lib/coaching/listed";
import { listRaces } from "@/lib/coaching/people";
import { listPlan } from "@/lib/coaching/plan";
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

/** The runner's answers, races, consents and last four weeks of the plan, for their coach only, while coaching lasts. */
async function Profile({ params }: Props) {
  const open = await openAthlete(params, "/profile");
  if ("show" in open) return open.show;
  const { db, coachId, athlete } = open;
  const who = { coachId, athleteId: athlete.id };
  const today = todayIn(new Date());
  const [races, plan] = await Promise.all([
    listRaces(db, who).then((r) => withListedDates(r ?? [])),
    listPlan(db, who, addDays(today, -27), today),
  ]);
  return <AthleteProfile id={athlete.id} plan={plan ?? []} today={today} profile={athlete.profile} races={races} since={athlete.since} demo={athlete.demo} ai={athlete.ai} />;
}
