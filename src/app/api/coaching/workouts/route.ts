import { coachOr, isUuid, problem, readBody } from "../../../../lib/coaching/access";
import { createWorkout, listWorkouts } from "../../../../lib/coaching/library";
import { sanitizeWorkout } from "../../../../lib/coaching/workout";

/** The coach's library, newest first. */
export async function GET() {
  const who = await coachOr();
  if ("response" in who) return who.response;
  return Response.json({ workouts: await listWorkouts(who.coach.db, who.coach.userId) });
}

/** Saves a new workout. Sending the same requestId again returns the one already saved. */
export async function POST(request: Request) {
  const who = await coachOr();
  if ("response" in who) return who.response;
  const body = await readBody(request);
  const workout = sanitizeWorkout(body.workout);
  if (!workout || !isUuid(body.requestId)) return problem(400, "bad workout");
  return Response.json({ workout: await createWorkout(who.coach.db, who.coach.userId, workout, body.requestId) });
}
