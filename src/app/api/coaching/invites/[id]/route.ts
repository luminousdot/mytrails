import { coachOr, isUuid, problem } from "@/lib/coaching/access";
import { cancelInvite } from "@/lib/coaching/people";

/** Cancels an invite nobody has used. */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await coachOr();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return problem(400, "bad id");
  return (await cancelInvite(auth.coach.db, auth.coach.userId, id)) ? Response.json({ ok: true }) : problem(404, "not found");
}
