"use client";

// The fuel plan's inputs, kept in this browser: no account. "me" is the runner
// (same on every race page); "races" holds what they changed per race and
// distance. One store, so the sidebar and the phone card stay in step.

import { useSyncExternalStore } from "react";
import type { Conditions, Level } from "./fuel";

export type Me = { wtKg: number; tol: number; sweat: number | null; level: Level };
export type DistanceOverrides = { dur?: number; cond?: Conditions; start?: string };
export type RaceOverrides = { dist?: number; byDist?: Record<number, DistanceOverrides> };
export type FuelState = { me: Me; races: Record<string, RaceOverrides> };

const KEY = "mytrails:fuel:v1";
const DEFAULTS: FuelState = { me: { wtKg: 70, tol: 75, sweat: null, level: "steady" }, races: {} };

let state: FuelState = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<FuelState> | null;
    if (saved) state = { me: { ...DEFAULTS.me, ...saved.me }, races: saved.races ?? {} };
  } catch {}
}

function set(next: FuelState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function snapshot() {
  load();
  return state;
}

export function useFuelState(): FuelState {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULTS);
}

export function setMe(patch: Partial<Me>) {
  set({ ...state, me: { ...state.me, ...patch } });
}

export function setDistance(slug: string, dist: number) {
  set({ ...state, races: { ...state.races, [slug]: { ...state.races[slug], dist } } });
}

/** Set (or, with undefined, clear) one per-distance override. */
export function setOverride<K extends keyof DistanceOverrides>(
  slug: string,
  dist: number,
  key: K,
  value: DistanceOverrides[K] | undefined,
) {
  const race = state.races[slug] ?? {};
  const current = { ...race.byDist?.[dist] };
  if (value === undefined) delete current[key];
  else current[key] = value;
  set({ ...state, races: { ...state.races, [slug]: { ...race, byDist: { ...race.byDist, [dist]: current } } } });
}
