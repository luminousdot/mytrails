// Ask Summi: questions a runner can pick, each one a saved filter over the
// calendar. The answers are real races, so nothing is made up. A free-text
// box can later turn typed words into the same `SummiQuery`.
import type { Race, RaceFilters } from "./types";
import { matches, toDate, type FilterableRace } from "./race-utils";

/** What Summi needs of a race: small enough to send to every page. */
export type SummiRace = FilterableRace &
  Pick<Race, "id" | "slug" | "date_start" | "date_end">;

export function toSummiRace(r: Race): SummiRace {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    city: r.city,
    country: r.country,
    date_start: r.date_start,
    date_end: r.date_end,
    itra_points: r.itra_points,
    series: r.series?.map((s) => ({ slug: s.slug, title: s.title })),
    distances: r.distances.map((d) => ({ distance_km: d.distance_km, elevation_gain_m: d.elevation_gain_m })),
  };
}

type SummiQuery = {
  filters?: Partial<RaceFilters>;
  /** 0 = this month, 1 = next month. */
  month?: 0 | 1;
  /** A distance under 21 km that climbs no more than this. */
  gentle?: number;
  sort?: "date" | "points";
};

export const summiGroups = {
  when: ["thisMonth", "nextMonth", "next"],
  far: ["first", "marathon", "ultra"],
  where: ["serbia", "wst"],
  points: ["itra", "topItra"],
} as const;

export type SummiGroup = keyof typeof summiGroups;
export type SummiQuestion = (typeof summiGroups)[SummiGroup][number];

const queries: Record<SummiQuestion, SummiQuery> = {
  thisMonth: { month: 0 },
  nextMonth: { month: 1 },
  next: {},
  first: { filters: { distance: "short" }, gentle: 600 },
  marathon: { filters: { distance: "marathon" } },
  ultra: { filters: { distance: "ultra" } },
  serbia: { filters: { country: "Serbia" } },
  wst: { filters: { series: "wst" } },
  itra: { filters: { itraOnly: true } },
  topItra: { filters: { itraOnly: true }, sort: "points" },
};

const noFilters: RaceFilters = { country: "all", series: "all", distance: "all", itraOnly: false, search: "" };

function monthStart(today: Date, offset: number) {
  return new Date(today.getFullYear(), today.getMonth() + offset, 1);
}

export type SummiAnswer = { total: number; races: SummiRace[]; calendarQuery: string };

/** The races that answer a question, soonest (or most points) first, from today on. */
export function answer(question: SummiQuestion, races: SummiRace[], today = new Date(), limit = 5): SummiAnswer {
  const q = queries[question];
  const filters = { ...noFilters, ...q.filters };
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let found = races.filter((r) => toDate(r.date_end ?? r.date_start) >= from && matches(r, filters));
  if (q.month !== undefined) {
    const start = monthStart(today, q.month);
    const end = monthStart(today, q.month + 1);
    found = found.filter((r) => {
      const d = toDate(r.date_start);
      return d >= start && d < end;
    });
  }
  if (q.gentle !== undefined) {
    const max = q.gentle;
    found = found.filter((r) =>
      r.distances.some((d) => (d.distance_km ?? 99) < 21 && (d.elevation_gain_m ?? 0) <= max),
    );
  }
  found.sort((a, b) =>
    q.sort === "points"
      ? (b.itra_points ?? 0) - (a.itra_points ?? 0) || a.date_start.localeCompare(b.date_start)
      : a.date_start.localeCompare(b.date_start),
  );

  // The same filters as an address the race explorer reads.
  const params = new URLSearchParams();
  if (filters.country !== "all") params.set("country", filters.country);
  if (filters.series !== "all") params.set("series", filters.series);
  if (filters.distance !== "all") params.set("distance", filters.distance);
  if (filters.itraOnly) params.set("itra", "1");
  if (q.month !== undefined) {
    const m = monthStart(today, q.month);
    params.set("month", `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`);
  }
  return { total: found.length, races: found.slice(0, limit), calendarQuery: params.toString() };
}
