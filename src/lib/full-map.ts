"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether a page is showing a map that fills the screen (the race map with its
 * pull-up sheet on phones). The footer steps aside while one is up.
 */
let count = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Mark a full-screen map as shown; returns the cleanup. */
export function showFullMap() {
  count++;
  emit();
  return () => {
    count--;
    emit();
  };
}

export function useFullMap() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => count > 0,
    () => false,
  );
}
