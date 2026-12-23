import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CoachHome } from "@/components/coaching/CoachHome";
import { localePath, type Locale } from "@/i18n";
import { pageLang } from "@/i18n/server";
import { coachingEnabled, getAccess } from "@/lib/coaching/access";
import { menuAthletes } from "@/lib/coaching/menu";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.athletes, robots: { index: false, follow: false } };
}

/** The coach's Home: the runners. */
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
  return <CoachHome athletes={await menuAthletes()} />;
}
