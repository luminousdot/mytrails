import { Skeleton } from "@once-ui-system/core/components/Skeleton";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CoachShell, RunnerSwitcher } from "../../../../components/coaching/CoachShell";
import { coachingEnabled } from "../../../../lib/coaching/access";
import { menuAthletes } from "../../../../lib/coaching/menu";

// Every coach screen renders inside this frame. It is mounted here, once,
// so the side menu's width and fold survive moving between screens.
export default function CoachLayout({ children }: { children: React.ReactNode }) {
  if (!coachingEnabled()) notFound();
  return (
    <CoachShell switcher={<Suspense fallback={<Skeleton shape="block" height="56" />}><Runners /></Suspense>}>{children}</CoachShell>
  );
}

async function Runners() {
  const athletes = await menuAthletes();
  return athletes.length ? <RunnerSwitcher athletes={athletes} /> : null;
}
