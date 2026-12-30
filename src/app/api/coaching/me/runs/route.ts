import { athleteOr, problem } from "@/lib/coaching/access";
import { isDay, todayIn } from "@/lib/coaching/days";
import { listTraining } from "@/lib/coaching/plan";
import { addedOn, runsOn } from "@/lib/coaching/runs";

/** What a run from a file could be: that day's workouts, what is already reported, and the day it was added if it was. */
export async function GET(request: Request) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const { searchParams } = new URL(request.url);
  const [day, start] = [searchParams.get("day"), searchParams.get("start") ?? ""];
  if (!isDay(day) || Number.isNaN(Date.parse(start))) return problem(400, "bad day");
  const { db, userId } = a.athlete;
  const [items, runs, twice] = await Promise.all([
    day <= todayIn(new Date()) ? listTraining(db, userId, day, day) : [], runsOn(db, userId, day), addedOn(db, userId, start),
  ]);
  return Response.json({ planned: items.filter((p) => p.kind === "workout"), runs, twice });
}
