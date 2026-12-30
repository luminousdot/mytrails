import { isUuid, problem, readBody, signedInOr } from "@/lib/coaching/access";
import { react } from "@/lib/coaching/messages";

/** Adds or takes back a reaction to a run, the runner's own or one of a coach's runner. */
export async function PUT(request: Request, { params }: { params: Promise<{ run: string }> }) {
  const a = await signedInOr();
  if ("response" in a) return a.response;
  const { run } = await params;
  const { reaction, on } = await readBody(request);
  if (!isUuid(run) || typeof reaction !== "string" || typeof on !== "boolean") return problem(400, "bad request");
  return (await react(a.user.db, a.user.userId, run, reaction, on)) ? Response.json({ ok: true }) : problem(404, "not found");
}
