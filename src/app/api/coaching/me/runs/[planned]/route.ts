import { athleteOr, isUuid, problem, readBody } from "@/lib/coaching/access";
import { todayIn } from "@/lib/coaching/days";
import { cleanReport } from "@/lib/coaching/report";
import { removeRun, saveRun } from "@/lib/coaching/runs";

type Ctx = { params: Promise<{ planned: string }> };

/** Saves how a planned workout went, over what was said before. */
export async function PUT(request: Request, { params }: Ctx) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const { planned } = await params;
  const report = cleanReport((await readBody(request)).report);
  if (!isUuid(planned) || !report) return problem(400, "bad report");
  const run = await saveRun(a.athlete.db, a.athlete.userId, planned, report, todayIn(new Date()));
  return run ? Response.json({ run }) : problem(404, "not found");
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const { planned } = await params;
  if (!isUuid(planned)) return problem(400, "bad id");
  return (await removeRun(a.athlete.db, a.athlete.userId, planned)) ? Response.json({ ok: true }) : problem(404, "not found");
}
