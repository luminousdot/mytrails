import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoCoach } from "@/components/coaching/NoCoach";
import { RunnerMessages } from "@/components/coaching/RunnerMessages";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { conversation, wantsMail } from "@/lib/coaching/messages";
import { openMe, type Params } from "../gate";

type Props = { params: Params };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.menu.messages, robots: { index: false, follow: false } };
}

export default function MessagesPage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return <Suspense fallback={null}><Messages params={params} /></Suspense>;
}

/** The conversation with the coach, or with the last one, to read. */
async function Messages({ params }: Props) {
  const open = await openMe(params, "/coach/messages");
  if ("show" in open) return open.show;
  const { db, userId } = open;
  const [start, mail] = await Promise.all([conversation(db, { athleteId: userId }), wantsMail(db, userId)]);
  if (!start || (!start.open && !start.messages.length)) return <NoCoach />;
  return <RunnerMessages me="runner" other={start.coach} athleteId={null} start={start} mail={mail} today={todayIn(new Date())} />;
}
