import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoCoach } from "@/components/coaching/NoCoach";
import { RunnerMessages } from "@/components/coaching/RunnerMessages";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { demoMessages } from "@/lib/coaching/demoMessages";
import { openMe, type Params } from "../gate";
import { madeUp, myRuns } from "../runs";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.messages, robots: { index: false, follow: false } };
}

export default function MessagesPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Messages params={params} /></Suspense>;
}

/** The conversation with the coach. */
async function Messages({ params }: Props) {
  const open = await openMe(params, "/coach/messages");
  if ("show" in open) return open.show;
  const { db, userId, me } = open;
  if (!me.coach) return <NoCoach />;
  const today = todayIn(new Date());
  return <RunnerMessages me="runner" other={me.coach.name} demo={madeUp} start={demoMessages(await myRuns(db, userId, me, today))} today={today} />;
}
