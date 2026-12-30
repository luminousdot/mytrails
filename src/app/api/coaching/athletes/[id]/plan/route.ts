import { isUuid, problem, readBody } from "@/lib/coaching/access";
import { addDays, cleanNote, isDay } from "@/lib/coaching/days";
import { listPlan, placeNote, placeRest, placeWorkout } from "@/lib/coaching/plan";
import { coachRuns } from "@/lib/coaching/runs";
import { pairOr, type Ctx } from "@/lib/coaching/routes";

/** What this coach planned for the runner, up to 100 days at a time. */
export async function GET(request: Request, { params }: Ctx) {
  const p = await pairOr(params);
  if ("response" in p) return p.response;
  const url = new URL(request.url);
  const [from, to] = [url.searchParams.get("from"), url.searchParams.get("to")];
  if (!isDay(from) || !isDay(to) || to < from || addDays(from, 100) < to) return problem(400, "bad range");
  const plan = await listPlan(p.db, p.who, from, to);
  if (!plan) return problem(404, "not found");
  // A demo runner's runs are made up by the page, which keeps the ones it has.
  const demo = p.who.athleteId.startsWith("demo:");
  return Response.json(demo ? { plan } : { plan, runs: await coachRuns(p.db, p.who.coachId, p.who.athleteId) });
}

/** Places a library workout, a rest or a note on a day. The same requestId again returns the same one. */
export async function POST(request: Request, { params }: Ctx) {
  const p = await pairOr(params);
  if ("response" in p) return p.response;
  const b = await readBody(request);
  const { day, requestId } = b;
  if (!isDay(day) || !isUuid(requestId)) return problem(400, "bad request");
  let planned;
  if (b.rest === true) planned = await placeRest(p.db, p.who, { day, requestId });
  else if (b.note !== undefined) {
    const note = cleanNote(b.note);
    if (!note) return problem(400, "bad note");
    planned = await placeNote(p.db, p.who, { day, note, requestId });
  } else if (isUuid(b.workoutId)) planned = await placeWorkout(p.db, p.who, { workoutId: b.workoutId, day, requestId });
  else return problem(400, "bad request");
  return planned ? Response.json({ planned }) : problem(404, "not found");
}
