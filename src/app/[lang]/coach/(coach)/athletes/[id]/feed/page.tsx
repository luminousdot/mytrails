import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RunFeed } from "@/components/coaching/RunFeed";
import { Column } from "@once-ui-system/core/components/Column";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { openAthlete, type Params } from "../gate";
import { madeUpRuns } from "../runs";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.feed, robots: { index: false, follow: false } };
}

export default async function FeedPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return (
    <Suspense fallback={null}>
      <Feed params={params} />
    </Suspense>
  );
}

/** What one runner did, newest first. */
async function Feed({ params }: Props) {
  const open = await openAthlete(params, "/feed");
  if ("show" in open) return open.show;
  const { db, coachId, athlete } = open;
  const today = todayIn(new Date());
  const { t } = await pageLang(params);
  return (
    <Column maxWidth="s">
      <RunFeed runs={await madeUpRuns(db, coachId, athlete, today)} today={today} title={t.coaching.menu.feed} />
    </Column>
  );
}
