"use client";

// Each tool's answers and wizard position, kept in this tab (sessionStorage), so
// a runner who leaves to sign in comes back to the same step with their answers.

import { useCallback, useSyncExternalStore } from "react";

const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();
const PREFIX = "mytrails:tool:";

function read<T>(key: string, initial: T): T {
  if (cache.has(key)) return cache.get(key) as T;
  let value = initial;
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    if (raw) value = { ...initial, ...JSON.parse(raw) };
  } catch {}
  cache.set(key, value);
  return value;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Like useState for a plain object, remembered for the tab; the server render uses `initial`. */
export function useToolState<T extends object>(key: string, initial: T): [T, (patch: Partial<T> | ((s: T) => Partial<T>)) => void, () => void] {
  const state = useSyncExternalStore(subscribe, () => read(key, initial), () => initial);
  const set = useCallback(
    (patch: Partial<T> | ((s: T) => Partial<T>)) => {
      const prev = read(key, initial);
      const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
      cache.set(key, next);
      try {
        window.sessionStorage.setItem(PREFIX + key, JSON.stringify(next));
      } catch {}
      listeners.forEach((l) => l());
    },
    // `initial` is a fresh object each render; the key alone names the state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  const reset = useCallback(() => {
    cache.set(key, initial);
    try {
      window.sessionStorage.removeItem(PREFIX + key);
    } catch {}
    listeners.forEach((l) => l());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [state, set, reset];
}
