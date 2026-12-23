import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Column } from "@once-ui-system/core/components/Column";
import { RunFeed } from "@/components/coaching/RunFeed";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { openMe, type Params } from "../gate";
import { myRuns } from "../runs";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.feed, robots: { index: false, follow: false } };
}

export default function FeedPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Feed params={params} /></Suspense>;
}

/** What the runner did, newest first. */
async function Feed({ params }: Props) {
  const open = await openMe(params, "/coach/feed");
  if ("show" in open) return open.show;
  const { db, userId, me } = open;
  const today = todayIn(new Date());
  const { t } = await pageLang(params);
  return (
    <Column maxWidth="s">
      <RunFeed runs={await myRuns(db, userId, me, today)} today={today} title={t.coaching.menu.feed} own={{ coach: me.coach?.name ?? null }} />
    </Column>
  );
}
