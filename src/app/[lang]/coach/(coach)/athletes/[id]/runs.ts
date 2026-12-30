import { addDays } from "@/lib/coaching/days";
import { demoRuns } from "@/lib/coaching/demoRuns";
import type { Db } from "@/lib/coaching/library";
import type { Athlete } from "@/lib/coaching/people";
import { listPlan } from "@/lib/coaching/plan";
import type { FeedRun } from "@/lib/coaching/report";
import { coachRuns } from "@/lib/coaching/runs";

/** What one runner reported. A demo runner can't report, so theirs are made up. */
export async function runsOf(db: Db, coachId: string, athlete: Athlete, today: string): Promise<FeedRun[]> {
  return athlete.demo ? madeUpRuns(db, coachId, athlete, today) : coachRuns(db, coachId, athlete.id);
}

export async function madeUpRuns(db: Db, coachId: string, { id, demo, profile }: Athlete, today: string): Promise<FeedRun[]> {
  if (!demo) return [];
  const plan = await listPlan(db, { coachId, athleteId: id }, addDays(today, -14), today);
  return demoRuns({ id, name: profile.name, injuries: profile.injuries, hours: profile.hours }, plan ?? [], today);
}
