import { athleteOr, isUuid, problem, readBody } from "@/lib/coaching/access";
import { addDays, isDay, todayIn } from "@/lib/coaching/days";
import { cleanReport, MAX_NAME } from "@/lib/coaching/report";
import { removeRun, saveExtra, saveRun } from "@/lib/coaching/runs";

type Ctx = { params: Promise<{ id: string }> };

/** The day and name of a run nobody planned, "bad" when unfit, or null for a planned workout. */
function extraOf(x: unknown, today: string): { day: string; name: string } | "bad" | null {
  if (x === undefined || x === null) return null;
  const { day, name } = x as Record<string, unknown>;
  const clean = typeof name === "string" ? name.trim() : "";
  // Tomorrow is allowed: it may already be that where the runner is.
  return isDay(day) && day <= addDays(today, 1) && clean && clean.length <= MAX_NAME ? { day, name: clean } : "bad";
}

/**
 * Saves how a workout went, over what was said before. The id is the planned workout's,
 * or with `extra` the run's own, for one from a file that wasn't in the plan.
 */
export async function PUT(request: Request, { params }: Ctx) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const { id } = await params;
  const body = await readBody(request);
  const today = todayIn(new Date());
  const [report, extra] = [cleanReport(body.report), extraOf(body.extra, today)];
  if (!isUuid(id) || !report || extra === "bad" || (extra && !report.start)) return problem(400, "bad report");
  const { db, userId } = a.athlete;
  const run = extra ? await saveExtra(db, userId, id, extra, report) : await saveRun(db, userId, id, report, today);
  if (!run) return problem(404, "not found");
  return "twice" in run ? Response.json(run, { status: 409 }) : Response.json({ run });
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const { id } = await params;
  if (!isUuid(id)) return problem(400, "bad id");
  return (await removeRun(a.athlete.db, a.athlete.userId, id)) ? Response.json({ ok: true }) : problem(404, "not found");
}
