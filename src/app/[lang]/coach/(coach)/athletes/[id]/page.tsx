import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Board } from "@/components/coaching/Board";
import { pageLang } from "@/i18n/server";
import { coachingEnabled } from "@/lib/coaching/access";
import { monthGrid, todayIn } from "@/lib/coaching/days";
import { listWorkouts } from "@/lib/coaching/library";
import { listRaces } from "@/lib/coaching/people";
import { listPlan } from "@/lib/coaching/plan";
import { withListedDates } from "@/lib/coaching/listed";
import { openAthlete } from "./gate";
import { runsOf } from "./runs";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.coaching.board.label, robots: { index: false, follow: false } };
}

export default async function AthletePage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return (
    <Suspense fallback={null}>
      <AthleteBoard params={params} />
    </Suspense>
  );
}

async function AthleteBoard({ params }: { params: Props["params"] }) {
  const open = await openAthlete(params);
  if ("show" in open) return open.show;
  const { db, coachId, athlete } = open;
  const today = todayIn(new Date());
  const grid = monthGrid(today);
  const who = { coachId, athleteId: athlete.id };
  const [plan, races, workouts, runs] = await Promise.all([
    listPlan(db, who, grid.from, grid.to),
    listRaces(db, who),
    listWorkouts(db, coachId),
    runsOf(db, coachId, athlete, today),
  ]);
  const shown = await withListedDates(races ?? []);
  return (
    <Board key={athlete.id} athleteId={athlete.id} name={athlete.profile.name} today={today} plan={plan ?? []} runs={runs} races={shown} workouts={workouts}
      canType={!!process.env.ANTHROPIC_API_KEY} />
  );
}
