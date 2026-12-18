import { athleteOr, problem, readBody } from "@/lib/coaching/access";
import { saveProfile } from "@/lib/coaching/people";
import { cleanProfile } from "@/lib/coaching/person";

export async function PUT(request: Request) {
  const a = await athleteOr();
  if ("response" in a) return a.response;
  const profile = cleanProfile((await readBody(request)).profile);
  if (!profile) return problem(400, "bad profile");
  return (await saveProfile(a.athlete.db, a.athlete.userId, profile)) ? Response.json({ ok: true }) : problem(404, "not joined");
}
