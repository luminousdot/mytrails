import type { Metadata } from "next";
import { Heading } from "@once-ui-system/core";
import { notFound } from "next/navigation";
import { AthleteShell } from "../../../../components/coaching/AthleteShell";
import { pageLang } from "../../../../i18n/server";
import { coachingEnabled } from "../../../../lib/coaching/access";

type Props = { params: Promise<{ lang: string }> };

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The runner's plan. A plain page until the plan itself is built. */
export default async function TrainingPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  const { t } = await pageLang(params);
  return (
    <AthleteShell isCoach={false}>
      <Heading as="h1" textVariant="display-strong-s">{t.coaching.runnerNav.plan}</Heading>
    </AthleteShell>
  );
}
