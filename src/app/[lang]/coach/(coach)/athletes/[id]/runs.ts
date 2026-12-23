import { addDays } from "@/lib/coaching/days";
import { demoRuns, type FeedRun } from "@/lib/coaching/demoRuns";
import type { Db } from "@/lib/coaching/library";
import type { Athlete } from "@/lib/coaching/people";
import { listPlan } from "@/lib/coaching/plan";

/** Finished runs can't be stored yet, so only demo runners have any, and those are made up. */
export async function madeUpRuns(db: Db, coachId: string, { id, demo, profile }: Athlete, today: string): Promise<FeedRun[]> {
  if (!demo) return [];
  const plan = await listPlan(db, { coachId, athleteId: id }, addDays(today, -14), today);
  return demoRuns({ id, name: profile.name, injuries: profile.injuries, hours: profile.hours }, plan ?? [], today);
}
