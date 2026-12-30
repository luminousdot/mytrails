import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DemoMessages, RunnerMessages } from "@/components/coaching/RunnerMessages";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { demoMessages } from "@/lib/coaching/demoMessages";
import { conversation, wantsMail } from "@/lib/coaching/messages";
import { openAthlete, type Params } from "../gate";
import { madeUpRuns } from "../runs";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.messages, robots: { index: false, follow: false } };
}

export default async function MessagesPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return (
    <Suspense fallback={null}>
      <Messages params={params} />
    </Suspense>
  );
}

/** The conversation with one runner. A demo runner's is made up. */
async function Messages({ params }: Props) {
  const open = await openAthlete(params, "/messages");
  if ("show" in open) return open.show;
  const { db, coachId, athlete } = open;
  const today = todayIn(new Date());
  const who = { me: "coach", other: athlete.profile.name, today } as const;
  if (athlete.demo) return <DemoMessages {...who} start={demoMessages(await madeUpRuns(db, coachId, athlete, today))} />;
  const [start, mail] = await Promise.all([conversation(db, { coachId, athleteId: athlete.id }), wantsMail(db, coachId)]);
  if (!start) notFound();
  return <RunnerMessages key={athlete.id} {...who} athleteId={athlete.id} start={start} mail={mail} />;
}
