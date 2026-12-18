import { problem, readBody, realEmail, signedInOr } from "@/lib/coaching/access";
import { cleanRace } from "@/lib/coaching/days";
import { acceptInvite, hashToken } from "@/lib/coaching/people";
import { cleanProfile, CONSENT_VERSION } from "@/lib/coaching/person";

/**
 * Joins the coach who sent the invite. The token travels in the body, so it
 * stays out of request logs. Safe to send again.
 */
export async function POST(request: Request) {
  const auth = await signedInOr();
  if ("response" in auth) return auth.response;
  const { db, userId, email } = auth.user;
  if (!realEmail(email)) return problem(403, "no email");
  const b = await readBody(request);
  const profile = cleanProfile(b.profile);
  const race = b.race === null || b.race === undefined ? null : cleanRace(b.race);
  if (typeof b.token !== "string" || b.token.length > 100 || b.adult !== true || b.health !== true || typeof b.ai !== "boolean"
    || !profile || (b.race != null && !race))
    return problem(400, "bad request");
  if (b.consent !== CONSENT_VERSION) return problem(409, "consent changed");
  const result = await acceptInvite(db, { hash: hashToken(b.token), athleteId: userId, consent: CONSENT_VERSION, profile, race, ai: b.ai });
  if (result === "joined") return Response.json({ ok: true });
  if (result === "gone") return problem(410, "gone");
  return problem(409, result === "own" ? "own" : "has coach");
}
