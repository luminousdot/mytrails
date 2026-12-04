"use client";

import { useEffect, useSyncExternalStore } from "react";
import { authClient } from "./auth/client";

/**
 * Saved races ("My races"): a list of race ids in this browser, mirrored to
 * the account when someone is signed in (/api/saved), so it follows them to
 * other devices. Signing in merges what the browser had with the account's.
 */

const KEY = "mytrails:saved";
const EVENT = "mytrails:saved";
const EMPTY: string[] = [];

let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(ids: string[], sync: boolean) {
  cache = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
  if (sync) void push(ids);
}

let signedIn = false;
/** The account whose list this page has loaded, so several buttons on a page fetch it once. */
let loadedFor: string | null = null;
const OWNER_KEY = "mytrails:saved-owner";

async function push(ids: string[]) {
  if (!signedIn) return;
  await fetch("/api/saved", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) }).catch(() => {});
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      onChange();
    }
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The saved race ids, and a way to save or unsave one. */
export function useSavedRaces() {
  const ids = useSyncExternalStore(subscribe, read, () => EMPTY);
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;

  // Signed in, the account's list is the truth. The first time this browser
  // sees this account, what it saved while signed out is added to it.
  useEffect(() => {
    signedIn = !!userId;
    if (!userId || loadedFor === userId) return;
    loadedFor = userId;
    fetch("/api/saved")
      .then((r) => r.json() as Promise<{ ids: string[] | null }>)
      .then(({ ids: remote }) => {
        if (!remote) return;
        const known = localStorage.getItem(OWNER_KEY) === userId;
        const next = known ? remote : [...new Set([...remote, ...read()])];
        localStorage.setItem(OWNER_KEY, userId);
        write(next, next.length !== remote.length);
      })
      .catch(() => {
        loadedFor = null;
      });
  }, [userId]);

  const toggle = (id: string) => {
    const now = read();
    write(now.includes(id) ? now.filter((x) => x !== id) : [...now, id], true);
  };
  return { ids, isSaved: (id: string) => ids.includes(id), toggle };
}
