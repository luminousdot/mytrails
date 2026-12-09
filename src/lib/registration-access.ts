import "server-only";

import { getSession } from "./auth/session";
import { getSubmission } from "./organizer";
import type { Race } from "./types";

export async function registrationOrganizer(race: Race) {
  if (!race.registration) return null;
  const session = await getSession();
  if (!session) return null;
  const submission = await getSubmission(race.registration.submissionId);
  return submission?.status === "approved" && submission.organizer_user_id === session.user.id ? session.user : null;
}
