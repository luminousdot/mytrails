import { athleteOr, problem } from "@/lib/coaching/access";
import { endCoaching } from "@/lib/coaching/people";

/** The runner ends coaching. Their data stays theirs. */
export async function POST() {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  return (await endCoaching(a.athlete.db, { athleteId: a.athlete.userId })) ? Response.json({ ok: true }) : problem(404, "no coach");
}
