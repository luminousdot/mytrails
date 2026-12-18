import { coachOr } from "@/lib/coaching/access";
import { createInvite, newToken } from "@/lib/coaching/people";

/** A new invite link. The token is shown once; only its hash is kept. */
export async function POST() {
  const auth = await coachOr();
  if ("response" in auth) return auth.response;
  const { token, hash } = newToken();
  const invite = await createInvite(auth.coach.db, auth.coach.userId, hash);
  return Response.json({ ...invite, token }, { headers: { "cache-control": "no-store" } });
}
