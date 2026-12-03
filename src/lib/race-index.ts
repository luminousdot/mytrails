"use client";
// The slim calendar every page shares in the browser: Ask Summi and the header
// search read it. The layout loads it once on the server and hands it over here.
import { useEffect, useSyncExternalStore } from "react";
import type { SummiRace } from "./ask-summi";

export type SeriesRef = { slug: string; title: string };
type RaceIndex = { races: SummiRace[]; series: SeriesRef[] };

const empty: RaceIndex = { races: [], series: [] };
let index = empty;
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function useRaceIndex(): RaceIndex {
  return useSyncExternalStore(subscribe, () => index, () => empty);
}

/** Renders nothing; puts the calendar where the client components can read it. */
export function RaceIndexInit({ races, series }: RaceIndex) {
  useEffect(() => {
    index = { races, series };
    listeners.forEach((l) => l());
  }, [races, series]);
  return null;
}
