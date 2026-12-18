import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AthleteNav, CoachShell } from "../../../../components/coaching/CoachShell";
import { coachingEnabled, getAccess } from "../../../../lib/coaching/access";
import { listAthletes } from "../../../../lib/coaching/people";

// Every coach screen renders inside the side menu. It is mounted here, once,
// so the menu's width and fold survive moving between screens.
export default function CoachLayout({ children }: { children: React.ReactNode }) {
  if (!coachingEnabled()) notFound();
  return (
    <CoachShell athletes={<Suspense fallback={null}><Athletes /></Suspense>}>{children}</CoachShell>
  );
}

/** The coach's runners, by name. Nothing for anyone who isn't a coach: their page says why. */
async function Athletes() {
  // Only for a real visit: reading the session must not run while prefetching.
  await connection();
  const access = await getAccess();
  if (access.kind !== "in" || !access.coach) return null;
  const athletes = await listAthletes(access.db, access.userId);
  return (
    <AthleteNav isAthlete={access.athlete} athletes={athletes.map((a) => ({ id: a.id, name: a.profile.name, demo: a.demo }))} />
  );
}
