import { coachOr, isUuid, problem, readBody } from "../../../../../lib/coaching/access";
import { getWorkout, setDeleted, updateWorkout } from "../../../../../lib/coaching/library";
import { sanitizeWorkout } from "../../../../../lib/coaching/workout";

type Context = { params: Promise<{ id: string }> };

/** Saves over the version the coach was looking at. If someone saved a newer one, answers 409 with it. */
export async function PUT(request: Request, { params }: Context) {
  const who = await coachOr();
  if ("response" in who) return who.response;
  const { db, userId } = who.coach;
  const { id } = await params;
  const body = await readBody(request);
  const workout = sanitizeWorkout(body.workout);
  if (!isUuid(id) || !workout || !Number.isInteger(body.version)) return problem(400, "bad workout");
  const result = await updateWorkout(db, userId, id, workout, body.version as number);
  if (result === "stale") {
    const current = await getWorkout(db, userId, id);
    if (current) return problem(409, "newer version", { workout: current });
  }
  if (!result || result === "stale") return problem(404, "not found");
  return Response.json({ workout: result });
}

/** Deletes a workout, or brings it back with `deleted: false`. */
export async function PATCH(request: Request, { params }: Context) {
  const who = await coachOr();
  if ("response" in who) return who.response;
  const { id } = await params;
  const { deleted } = await readBody(request);
  if (!isUuid(id) || typeof deleted !== "boolean") return problem(400, "bad request");
  return (await setDeleted(who.coach.db, who.coach.userId, id, deleted)) ? Response.json({ ok: true }) : problem(404, "not found");
}
