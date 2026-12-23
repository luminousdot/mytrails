import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AthleteProfile } from "@/components/coaching/AthleteProfile";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { addDays, todayIn } from "@/lib/coaching/days";
import { withListedDates } from "@/lib/coaching/listed";
import { listTraining } from "@/lib/coaching/plan";
import { openMe, type Params } from "../gate";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.athleteProfile.label, robots: { index: false, follow: false } };
}

export default function ProfilePage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Profile params={params} /></Suspense>;
}

/** The runner as their coach sees them, from published items only. */
async function Profile({ params }: Props) {
  const open = await openMe(params, "/coach/profile");
  if ("show" in open) return open.show;
  const { db, userId, me } = open;
  const today = todayIn(new Date());
  const [races, plan] = await Promise.all([withListedDates(me.races), listTraining(db, userId, addDays(today, -27), today)]);
  return (
    <AthleteProfile id={null} coach={me.coach?.name} plan={plan} today={today} profile={me.profile} races={races}
      since={me.coach?.since ?? null} demo={false} ai={!!me.coach?.aiConsentedAt} />
  );
}
