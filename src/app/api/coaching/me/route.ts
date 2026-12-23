import { getAccess, signedInOr } from "@/lib/coaching/access";
import { deleteAthlete } from "@/lib/coaching/plan";

/** Whether the person asking coaches or is coached, for the account menu. Neither when signed out or coaching is off. */
export async function GET() {
  const access = await getAccess();
  const on = access.kind === "in";
  return Response.json({ coach: on && access.coach, athlete: on && access.athlete });
}

/** Deletes everything coaching holds about the runner. The mytrail.run account stays. */
export async function DELETE() {
  const auth = await signedInOr();
  if ("response" in auth) return auth.response;
  await deleteAthlete(auth.user.db, auth.user.userId);
  return Response.json({ ok: true });
}
