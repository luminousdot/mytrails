import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CoachHome } from "@/components/coaching/CoachHome";
import { localePath, type Locale } from "@/i18n";
import { pageLang } from "@/i18n/server";
import { coachingEnabled, getAccess } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import type { Db } from "@/lib/coaching/library";
import { menuAthletes } from "@/lib/coaching/menu";
import { runTalk } from "@/lib/coaching/messages";
import { listAthletes } from "@/lib/coaching/people";
import { mergeRuns } from "@/lib/coaching/report";
import { coachRuns } from "@/lib/coaching/runs";
import { madeUpRuns } from "./[id]/runs";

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
  const talk = await runTalk(access.db, { coachId: access.userId, athleteId: "" }, runs.filter((r) => !r.demo).map((r) => r.id));
  return <CoachHome athletes={athletes} runs={runs} talk={talk} today={today} />;
}

/** Every runner's runs in one feed. */
async function feedRuns(db: Db, coachId: string, today: string) {
  const [real, athletes] = await Promise.all([coachRuns(db, coachId), listAthletes(db, coachId)]);
  return mergeRuns([real, ...await Promise.all(athletes.filter((a) => a.demo).map((a) => madeUpRuns(db, coachId, a, today)))]);
}
