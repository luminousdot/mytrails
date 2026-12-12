"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "./auth/client";
import type { LoggedSession, StrengthLog } from "./strength";

export type FinishResult = "ok" | "signed-out" | "error";
/** "expired": the browser thinks it is signed in but the server doesn't. */
export type LoadState = "idle" | "loading" | "ready" | "expired" | "error";

// A session the runner finished while signed out: kept in this tab so it
// survives the trip through sign-in, then offered again on return.
const PENDING = "mytrails:strength:pending";

export function readPending(): LoggedSession | null {
  try {
    return JSON.parse(window.sessionStorage.getItem(PENDING) ?? "null") as LoggedSession | null;
  } catch {
    return null;
  }
}
export function savePending(s: LoggedSession | null) {
  try {
    if (s) window.sessionStorage.setItem(PENDING, JSON.stringify(s));
    else window.sessionStorage.removeItem(PENDING);
  } catch {}
}

/**
 * The signed-in runner's leg strength log, from /api/strength. `log` is null
 * while it loads, when nobody is signed in, and when loading failed (`state`
 * says which). Finishing appends one session on the server.
 */
export function useStrengthLog() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string; log: StrengthLog | null; state: LoadState } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    fetch("/api/strength")
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const { log } = (await r.json()) as { log: StrengthLog | null };
        if (live) setLoaded({ userId, log, state: log ? "ready" : "expired" });
      })
      .catch(() => {
        if (live) setLoaded({ userId, log: null, state: "error" });
      });
    return () => {
      live = false;
    };
  }, [userId, attempt]);

  const mine = userId && loaded?.userId === userId ? loaded : null;
  const log = mine?.log ?? null;
  const state: LoadState = !userId ? "idle" : (mine?.state ?? "loading");

  const finish = useCallback(
    async (s: LoggedSession): Promise<FinishResult> => {
      if (!userId) return "signed-out";
      try {
        const res = await fetch("/api/strength", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ session: s }),
        });
        if (res.status === 401) return "signed-out";
        if (!res.ok) return "error";
        const { log: saved } = (await res.json()) as { log: StrengthLog };
        setLoaded({ userId, log: saved, state: "ready" });
        return "ok";
      } catch {
        return "error";
      }
    },
    [userId],
  );

  return { log, state, signedIn: !!userId, finish, retry: () => setAttempt((n) => n + 1) };
}
