import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AthleteShell } from "@/components/coaching/AthleteShell";
import { coachingEnabled } from "@/lib/coaching/access";

/** The runner's plan and settings share this frame, so the menu stays put between them. */
export default function AthleteLayout({ children }: { children: ReactNode }) {
  if (!coachingEnabled()) notFound();
  return <AthleteShell>{children}</AthleteShell>;
}
