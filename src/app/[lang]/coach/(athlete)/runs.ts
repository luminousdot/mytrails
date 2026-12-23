import { addDays } from "@/lib/coaching/days";
import { demoRuns, type FeedRun } from "@/lib/coaching/demoRuns";
import type { Db } from "@/lib/coaching/library";
import type { Me } from "@/lib/coaching/people";
import { listTraining } from "@/lib/coaching/plan";

/** Finished runs and messages are made up here, to see the screens in use. Never on the live site, where the runner is real. */
export const madeUp = process.env.NODE_ENV === "development";

/** Finished runs can't be stored yet, so a runner has none, except made-up ones in development. */
export async function myRuns(db: Db, userId: string, { profile }: Me, today: string): Promise<FeedRun[]> {
  if (!madeUp) return [];
  const plan = await listTraining(db, userId, addDays(today, -14), today);
  return demoRuns({ id: userId, name: profile.name, injuries: profile.injuries, hours: profile.hours }, plan, today);
}
