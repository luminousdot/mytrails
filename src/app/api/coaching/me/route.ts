import { signedInOr } from "@/lib/coaching/access";
import { deleteAthlete } from "@/lib/coaching/plan";

/** Deletes everything coaching holds about the runner. The mytrail.run account stays. */
export async function DELETE() {
  const auth = await signedInOr();
  if ("response" in auth) return auth.response;
  await deleteAthlete(auth.user.db, auth.user.userId);
  return Response.json({ ok: true });
}
