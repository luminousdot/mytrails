import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Training } from "@/components/coaching/Training";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { addDays, calendarRange, isDay, todayIn } from "@/lib/coaching/days";
import { withListedDates } from "@/lib/coaching/listed";
import { myRuns } from "@/lib/coaching/runs";
import { listTraining, waitingDays } from "@/lib/coaching/plan";
import { openMe, type Params } from "../gate";

type Props = { params: Params; searchParams: Promise<{ week?: string }> };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.runner.title, robots: { index: false, follow: false } };
}

/** The runner's plan. Rendered on the server from published items only, so a draft never reaches the browser. */
export default function TrainingPage({ params, searchParams }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Plan params={params} searchParams={searchParams} /></Suspense>;
}

async function Plan({ params, searchParams }: Props) {
  const open = await openMe(params, "/coach/training");
  if ("show" in open) return open.show;
  const { db, userId, me } = open;
  const today = todayIn(new Date());
  const { week } = await searchParams;
  const focus = isDay(week) ? week : today;
  const range = calendarRange(focus);
  // Today's page also asks about the last week, which can start in the month before.
  const lastWeek = addDays(today, -7);
  const { to } = range;
  const from = focus === today && lastWeek < range.from ? lastWeek : range.from;
  const [items, waiting, races, runs] = await Promise.all([
    listTraining(db, userId, from, to), waitingDays(db, userId, from, to), withListedDates(me.races), myRuns(db, userId),
  ]);
  return (
    <Training key={focus} today={today} focus={focus} items={items} runs={runs} waiting={me.coach ? waiting : []} races={races}
      coach={me.coach?.name ?? null} ended={!me.coach} />
  );
}
