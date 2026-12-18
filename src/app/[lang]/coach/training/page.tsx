import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AthleteShell } from "../../../../components/coaching/AthleteShell";
import { Training } from "../../../../components/coaching/Training";
import { localePath } from "../../../../i18n";
import { pageLang } from "../../../../i18n/server";
import { coachingEnabled, getAccess } from "../../../../lib/coaching/access";
import { addDays, isDay, mondayOf, todayIn } from "../../../../lib/coaching/days";
import { getMe } from "../../../../lib/coaching/people";
import { listTraining, waitingDays } from "../../../../lib/coaching/plan";
import { withListedDates } from "../../../../lib/coaching/listed";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ week?: string }> };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.runner.title, robots: { index: false, follow: false } };
}

/** The runner's plan. Rendered on the server from published items only, so a draft never reaches the browser. */
export default function TrainingPage({ params, searchParams }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Plan params={params} searchParams={searchParams} /></Suspense>;
}

async function Plan({ params, searchParams }: Props) {
  await connection();
  const { lang } = await pageLang(params);
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out") redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/coach/training"))}`);
  const me = access.athlete ? await getMe(access.db, access.userId) : null;
  if (!me) redirect(localePath(lang, "/coach"));

  const today = todayIn(new Date());
  const { week } = await searchParams;
  // Earlier and later pages are two weeks apart, counted from this week's Monday.
  const monday = isDay(week) ? mondayOf(week) : mondayOf(today);
  const to = addDays(monday, 13);
  const [items, waiting] = await Promise.all([
    listTraining(access.db, access.userId, monday, to),
    waitingDays(access.db, access.userId, monday, to),
  ]);
  const races = await withListedDates(me.races);

  return (
    <AthleteShell isCoach={access.coach}>
      <Training today={today} monday={monday} items={items} waiting={me.coach ? waiting : []} races={races}
        coach={me.coach?.name ?? null} ended={!me.coach} />
    </AthleteShell>
  );
}
