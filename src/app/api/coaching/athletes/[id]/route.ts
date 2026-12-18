import { endCoaching } from "@/lib/coaching/people";
import { problem } from "@/lib/coaching/access";
import { pairOr, type Ctx } from "@/lib/coaching/routes";

/** The coach ends coaching this runner. */
export async function DELETE(_: Request, { params }: Ctx) {
  const p = await pairOr(params);
  if ("response" in p) return p.response;
  return (await endCoaching(p.db, p.who)) ? Response.json({ ok: true }) : problem(404, "not found");
}
