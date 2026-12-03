// Steepness along a race route and its main climbs, from the GPX route
// ([lng, lat, km]) and the elevation profile ([km, metres]). The two come from
// the same track but count km slightly differently, so they meet by share of
// the course.

export type RoutePoint = [number, number, number];
export type Steepness = "climb" | "steep";
export type Section = ReturnType<typeof steepSections>[number];

/** Average grade over this many metres either side, so GPS noise doesn't paint the line. */
const WINDOW_M = 250;
export const CLIMB_GRADE = 0.05;
export const STEEP_GRADE = 0.1;
/** A climb ends once it has dropped this far below its top. */
const DIP_M = 40;
/** Smaller rises aren't called out. */
const MIN_GAIN_M = 150;

/** Elevation at a share (0–1) of the course. */
function elevationAt(profile: [number, number][], share: number): number {
  const km = share * profile[profile.length - 1][0];
  let lo = 0;
  let hi = profile.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (profile[mid][0] <= km) lo = mid;
    else hi = mid;
  }
  const [k0, e0] = profile[lo];
  const [k1, e1] = profile[hi];
  return k1 === k0 ? e0 : e0 + ((km - k0) / (k1 - k0)) * (e1 - e0);
}

/** Gaps shorter than this between climbing stretches are bridged, and stretches shorter than it dropped. */
const MIN_RUN_KM = 0.35;

/**
 * The stretches of the route that climb, as paths to draw over the base line:
 * `climb` from 5 %, `steep` from 10 %. Downhill and flat aren't returned.
 * Short blips are smoothed away so the line reads as a few clear sections.
 */
export function steepSections(route: RoutePoint[], profile: [number, number][]) {
  const total = route[route.length - 1][2];
  const grade = (km: number) => {
    const a = Math.max(0, km - WINDOW_M / 1000);
    const b = Math.min(total, km + WINDOW_M / 1000);
    if (b <= a) return 0;
    return (elevationAt(profile, b / total) - elevationAt(profile, a / total)) / ((b - a) * 1000);
  };
  // 0 flat or down, 1 climb, 2 steep, for each segment i (from point i to i + 1).
  const level: number[] = route.slice(1).map((p, i) => {
    const g = grade((route[i][2] + p[2]) / 2);
    return g >= STEEP_GRADE ? 2 : g >= CLIMB_GRADE ? 1 : 0;
  });
  const runs = () => {
    const out: { from: number; to: number; level: number }[] = [];
    for (let i = 0; i < level.length; i++) {
      const last = out[out.length - 1];
      if (last && last.level === level[i]) last.to = i;
      else out.push({ from: i, to: i, level: level[i] });
    }
    return out;
  };
  const length = (r: { from: number; to: number }) => route[r.to + 1][2] - route[r.from][2];
  // Short flat gaps inside a climb become climb; short steep bits inside a climb become climb.
  for (const r of runs()) {
    if (length(r) >= MIN_RUN_KM) continue;
    const before = level[r.from - 1] ?? 0;
    const after = level[r.to + 1] ?? 0;
    if (r.level === 0 && before > 0 && after > 0) level.fill(1, r.from, r.to + 1);
    else if (r.level === 2 && (before < 2 || after < 2)) level.fill(Math.max(1, Math.min(before, after)), r.from, r.to + 1);
    // A short easier bit at either end of a steep stretch reads as part of it.
    else if (r.level === 1 && (before === 2 || after === 2)) level.fill(2, r.from, r.to + 1);
  }
  // Then drop climbing stretches that are still too short to matter.
  for (const r of runs()) if (r.level > 0 && length(r) < MIN_RUN_KM && (level[r.from - 1] ?? 0) === 0 && (level[r.to + 1] ?? 0) === 0) level.fill(0, r.from, r.to + 1);

  return runs()
    .filter((r) => r.level > 0)
    .map((r, i) => {
      const fromKm = route[r.from][2];
      const toKm = route[r.to + 1][2];
      const gain = elevationAt(profile, toKm / total) - elevationAt(profile, fromKm / total);
      return {
        id: i,
        kind: (r.level === 2 ? "steep" : "climb") as Steepness,
        path: route.slice(r.from, r.to + 2).map((p) => [p[0], p[1]] as [number, number]),
        /** Route point indexes it spans, to find it under the pointer. */
        fromIndex: r.from,
        toIndex: r.to + 1,
        /** Shares of the course, to find it on the elevation profile. */
        from: fromKm / total,
        to: toKm / total,
        km: toKm - fromKm,
        gain: Math.round(gain / 10) * 10,
        grade: gain / ((toKm - fromKm) * 1000),
      };
    });
}

export type Climb = {
  n: number;
  /** In profile km, which the elevation chart uses. */
  startKm: number;
  endKm: number;
  gain: number;
  /** Shares of the course, to find it on the route. */
  from: number;
  to: number;
};

/** The biggest climbs (up to `limit`), in course order: a rise that keeps going until it drops 40 m below its top. */
export function mainClimbs(profile: [number, number][], limit = 3): Climb[] {
  const total = profile[profile.length - 1][0];
  const found: Omit<Climb, "n" | "from" | "to">[] = [];
  let low = profile[0];
  let top = profile[0];
  const close = () => {
    const gain = top[1] - low[1];
    if (gain >= MIN_GAIN_M && top[0] > low[0]) found.push({ startKm: low[0], endKm: top[0], gain: Math.round(gain / 10) * 10 });
  };
  for (const p of profile) {
    if (p[1] > top[1]) top = p;
    if (p[1] < top[1] - DIP_M) {
      close();
      low = p;
      top = p;
    } else if (p[1] < low[1]) {
      // Still within the dip tolerance of a rise that never got going: start over lower.
      low = p;
      top = p;
    }
  }
  close();
  return found
    .sort((a, b) => b.gain - a.gain)
    .slice(0, limit)
    .sort((a, b) => a.startKm - b.startKm)
    .map((c, i) => ({ ...c, n: i + 1, from: c.startKm / total, to: c.endKm / total }));
}

/** The part of the route between two shares of the course. */
export function routeBetween(route: RoutePoint[], from: number, to: number): [number, number][] {
  const total = route[route.length - 1][2];
  return route.filter((p) => p[2] >= from * total && p[2] <= to * total).map((p) => [p[0], p[1]]);
}
