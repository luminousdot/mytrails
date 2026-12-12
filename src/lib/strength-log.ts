"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { authClient } from "./auth/client";
import { ownRace, type LoggedSession, type SeasonRace, type StrengthLog } from "./strength";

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

// A race the runner typed in because it isn't in the calendar: date and km,
// kept in this browser (it has no id to save to My races).
const OWN = "mytrails:strength:own-race";
const OWN_EVENT = "mytrails:strength:own-race";
let ownCache: { raw: string | null; race: SeasonRace | null } = { raw: null, race: null };

function readOwn(): SeasonRace | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(OWN);
  } catch {}
  if (raw !== ownCache.raw) {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(raw ?? "null");
    } catch {}
    ownCache = { raw, race: ownRace(parsed) };
  }
  return ownCache.race;
}

function subscribeOwn(onChange: () => void) {
  window.addEventListener(OWN_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(OWN_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The runner's own race (date + km), or null; set it to null to remove it. */
export function useOwnRace(): [SeasonRace | null, (r: { date: string; km: number } | null) => void] {
  const race = useSyncExternalStore(subscribeOwn, readOwn, () => null);
  const set = useCallback((r: { date: string; km: number } | null) => {
    try {
      if (r) window.localStorage.setItem(OWN, JSON.stringify(r));
      else window.localStorage.removeItem(OWN);
    } catch {}
    window.dispatchEvent(new Event(OWN_EVENT));
  }, []);
  return [race, set];
}
