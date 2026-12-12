"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "./auth/client";
import { MAX_SESSIONS, type LoggedSession, type StrengthLog } from "./strength";

export type FinishResult = "ok" | "signed-out" | "error";

/**
 * The signed-in runner's leg strength log, from /api/strength. `log` is null
 * while it loads and when nobody is signed in: the tool then works without one.
 */
export function useStrengthLog(): { log: StrengthLog | null; signedIn: boolean; finish: (s: LoggedSession) => Promise<FinishResult> } {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string; log: StrengthLog } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    fetch("/api/strength")
      .then((r) => r.json() as Promise<{ log: StrengthLog | null }>)
      .then(({ log }) => {
        if (live && log) setLoaded({ userId, log });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [userId]);

  const log = userId && loaded?.userId === userId ? loaded.log : null;

  const finish = useCallback(
    async (s: LoggedSession): Promise<FinishResult> => {
      if (!userId || !log) return "signed-out";
      const next: StrengthLog = { weights: { ...log.weights, ...s.weights }, sessions: [...log.sessions, s].slice(-MAX_SESSIONS) };
      try {
        const res = await fetch("/api/strength", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ log: next }),
        });
        if (res.status === 401) return "signed-out";
        if (!res.ok) return "error";
        const { log: saved } = (await res.json()) as { log: StrengthLog };
        setLoaded({ userId, log: saved });
        return "ok";
      } catch {
        return "error";
      }
    },
    [userId, log],
  );

  return { log, signedIn: !!userId, finish };
}
