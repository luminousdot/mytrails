import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "../../../components/TopBar";
import { NotCoach } from "../../../components/coaching/NotCoach";
import { localePath, type Locale } from "../../../i18n";
import { pageLang } from "../../../i18n/server";
import { coachingEnabled, getAccess } from "../../../lib/coaching/access";

type Props = { params: Promise<{ lang: string }> };

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Sends a coach to their runners and a runner to their plan. Anyone else sees the site's own menu and what the pilot is. */
export default async function CoachPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  const { lang } = await pageLang(params);
  return <Suspense fallback={null}><Route lang={lang} /></Suspense>;
}

async function Route({ lang }: { lang: Locale }) {
  await connection();
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out") redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/coach"))}`);
  if (access.coach) redirect(localePath(lang, "/coach/athletes"));
  if (access.athlete) redirect(localePath(lang, "/coach/training"));
  return (
    <>
      <TopBar />
      <main id="main" style={{ display: "flex", justifyContent: "center", padding: "0 16px" }}><NotCoach /></main>
    </>
  );
}
