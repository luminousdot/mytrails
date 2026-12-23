import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CoachHome } from "@/components/coaching/CoachHome";
import { RunFeed } from "@/components/coaching/RunFeed";
import { localePath, type Locale } from "@/i18n";
import { pageLang } from "@/i18n/server";
import { coachingEnabled, getAccess } from "@/lib/coaching/access";
import { addDays, todayIn } from "@/lib/coaching/days";
import { demoRuns, mergeRuns } from "@/lib/coaching/demoRuns";
import type { Db } from "@/lib/coaching/library";
import { menuAthletes } from "@/lib/coaching/menu";
import { listAthletes } from "@/lib/coaching/people";
import { listPlan } from "@/lib/coaching/plan";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.athletes, robots: { index: false, follow: false } };
}

/** The coach's Home: the runners and what they did. */
export default async function AthletesPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  const { lang } = await pageLang(params);
  return <Suspense fallback={null}><Runners lang={lang} /></Suspense>;
}

async function Runners({ lang }: { lang: Locale }) {
  await connection();
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out") redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/coach/athletes"))}`);
  // Not a coach: /coach knows where they belong, without the coach's menu.
  if (!access.coach) redirect(localePath(lang, "/coach"));
  const today = todayIn(new Date());
  const [athletes, runs] = await Promise.all([menuAthletes(), feedRuns(access.db, access.userId, today)]);
  return <CoachHome athletes={athletes} feed={runs.length ? <RunFeed runs={runs} today={today} /> : undefined} />;
}

/** Finished runs can't be stored yet, so only demo runners have any, and those are made up. */
async function feedRuns(db: Db, coachId: string, today: string) {
  const demo = (await listAthletes(db, coachId)).filter((a) => a.demo);
  return mergeRuns(await Promise.all(demo.map(async ({ id, profile }) =>
    demoRuns({ id, name: profile.name, injuries: profile.injuries }, (await listPlan(db, { coachId, athleteId: id }, addDays(today, -14), today)) ?? [], today))));
}
