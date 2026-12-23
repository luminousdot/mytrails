import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Library } from "../../../../../components/coaching/Library";
import { LibraryLoading } from "../../../../../components/coaching/LibraryLoading";
import { localePath, type Locale } from "../../../../../i18n";
import { pageLang } from "../../../../../i18n/server";
import { coachingEnabled, getAccess } from "../../../../../lib/coaching/access";
import { listWorkouts } from "../../../../../lib/coaching/library";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.title, robots: { index: false, follow: false } };
}

async function CoachLibrary({ lang }: { lang: Locale }) {
  // Only ever for a real visit: the session check reads the clock, so it must not run while prefetching.
  await connection();
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out") redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/coach/library"))}`);
  // Not a coach: /coach knows where they belong, without the coach's menu.
  if (!access.coach) redirect(localePath(lang, "/coach"));
  // Without a model key, typing would only fail, so the library offers building step by step.
  return <Library saved={await listWorkouts(access.db, access.userId)} canType={!!process.env.ANTHROPIC_API_KEY} />;
}

export default async function LibraryPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  const { lang } = await pageLang(params);
  return (
    <Suspense fallback={<LibraryLoading />}>
      <CoachLibrary lang={lang} />
    </Suspense>
  );
}
