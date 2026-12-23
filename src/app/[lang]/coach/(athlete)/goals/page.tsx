import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RaceGoals } from "@/components/coaching/RaceGoals";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { withListedDates } from "@/lib/coaching/listed";
import { openMe, type Params } from "../gate";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.goals, robots: { index: false, follow: false } };
}

export default function GoalsPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Goals params={params} /></Suspense>;
}

/** The races the runner trains for, and what they want from each. */
async function Goals({ params }: Props) {
  const open = await openMe(params, "/coach/goals");
  if ("show" in open) return open.show;
  const { me } = open;
  return <RaceGoals athleteId={null} runner={me.profile.name} races={await withListedDates(me.races)} today={todayIn(new Date())} />;
}
