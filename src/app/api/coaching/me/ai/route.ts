import { athleteOr, problem, readBody } from "@/lib/coaching/access";
import { setAiConsent } from "@/lib/coaching/people";

/** Gives or withdraws consent to the coach's AI assistant. Needs an active coach. */
export async function PUT(request: Request) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const { on } = await readBody(request);
  if (typeof on !== "boolean") return problem(400, "bad request");
  return (await setAiConsent(a.athlete.db, a.athlete.userId, on)) ? Response.json({ ok: true }) : problem(404, "no coach");
}
