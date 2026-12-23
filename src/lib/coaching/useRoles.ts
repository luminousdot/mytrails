"use client";

import { useEffect, useState } from "react";

type Roles = { coach: boolean; athlete: boolean };
const none: Roles = { coach: false, athlete: false };
// Asked once per person per page load; every header on the site shows the account menu.
const asked = new Map<string, Promise<Roles>>();

/** Whether the signed-in person coaches or is coached, for the account menu. Neither until known, or when coaching is off. */
export function useCoachingRoles(userId: string | undefined): Roles {
  const [known, setKnown] = useState<{ userId: string; roles: Roles } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    if (!asked.has(userId)) {
      asked.set(userId, fetch("/api/coaching/me").then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => {
        asked.delete(userId);
        return none;
      }));
    }
    asked.get(userId)!.then((roles) => { if (live) setKnown({ userId, roles }); });
    return () => { live = false; };
  }, [userId]);
  return known && known.userId === userId ? known.roles : none;
}
