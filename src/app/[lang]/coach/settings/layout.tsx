import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { AthleteShell } from "../../../../components/coaching/AthleteShell";
import { SettingsMenu } from "../../../../components/coaching/SettingsMenu";
import { localePath } from "../../../../i18n";
import { pageLang } from "../../../../i18n/server";
import { coachingEnabled, getAccess } from "../../../../lib/coaching/access";

type Props = { params: Promise<{ lang: string }>; children: ReactNode };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.runner.settings.label, robots: { index: false, follow: false } };
}

/** The runner's settings frame. Only someone who joined gets here; anyone else goes to /coach. */
export default function SettingsLayout({ params, children }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Frame params={params}>{children}</Frame></Suspense>;
}

async function Frame({ params, children }: Props) {
  await connection();
  const { lang } = await pageLang(params);
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out") redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/coach/settings"))}`);
  if (!access.athlete) redirect(localePath(lang, "/coach"));
  return <AthleteShell isCoach={access.coach}><SettingsMenu>{children}</SettingsMenu></AthleteShell>;
}
