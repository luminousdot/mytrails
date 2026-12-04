import "server-only";

import { headers } from "next/headers";
import { getAuth } from "../auth/server";

/**
 * The signed-in runner's own Strava data, fetched live with their token
 * (Better Auth refreshes it when it's about to expire). Strava's rules: show
 * it only to that runner, never on public pages, never to Ask Summi or any AI.
 */

const API = "https://www.strava.com/api/v3";
const RUNS = new Set(["Run", "TrailRun", "VirtualRun"]);

export type Totals = { count: number; distance: number; elevation: number; movingTime: number };
export type Gear = { id: string; name: string; distance: number; primary: boolean; retired: boolean };
export type Club = { id: number; name: string; url: string; image?: string; members: number };
export type Activity = {
  id: number;
  name: string;
  type: string;
  trail: boolean;
  date: string;
  distance: number;
  elevation: number;
  movingTime: number;
};
export type StravaProfile = {
  id: number;
  name: string;
  username?: string;
  image?: string;
  city?: string;
  country?: string;
  since?: string;
  premium: boolean;
  ytd: Totals;
  recent: Totals;
  all: Totals;
  shoes: Gear[];
  clubs: Club[];
  runs: Activity[];
};

export type StravaResult = { kind: "ok"; profile: StravaProfile } | { kind: "not-connected" } | { kind: "error" };

/** A valid access token for the signed-in user's Strava account, or null if they have none. */
async function stravaToken(): Promise<string | null> {
  const h = await headers();
  const auth = await getAuth();
  const accounts = await auth.api.listUserAccounts({ headers: h });
  const strava = accounts.find((a) => a.providerId === "strava");
  if (!strava) return null;
  const { accessToken } = await auth.api.getAccessToken({ body: { accountId: strava.id }, headers: h });
  return accessToken ?? null;
}

async function get<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!res.ok) throw new Error(`Strava ${path}: ${res.status}`);
  return (await res.json()) as T;
}

type RawTotals = { count: number; distance: number; elevation_gain: number; moving_time: number };
const totals = (t?: RawTotals): Totals => ({
  count: t?.count ?? 0,
  distance: t?.distance ?? 0,
  elevation: t?.elevation_gain ?? 0,
  movingTime: t?.moving_time ?? 0,
});

export async function getStravaProfile(): Promise<StravaResult> {
  let token: string | null;
  try {
    token = await stravaToken();
  } catch {
    return { kind: "error" };
  }
  if (!token) return { kind: "not-connected" };

  try {
    const athlete = await get<{
      id: number;
      username?: string;
      firstname?: string;
      lastname?: string;
      profile?: string;
      city?: string;
      country?: string;
      created_at?: string;
      premium?: boolean;
      summit?: boolean;
      shoes?: { id: string; name: string; distance: number; primary: boolean; retired?: boolean }[];
      clubs?: { id: number; name: string; url: string; profile_medium?: string; member_count?: number }[];
    }>(token, "/athlete");

    const [stats, activities] = await Promise.all([
      get<{ ytd_run_totals?: RawTotals; recent_run_totals?: RawTotals; all_run_totals?: RawTotals }>(token, `/athletes/${athlete.id}/stats`),
      get<
        {
          id: number;
          name: string;
          sport_type?: string;
          type: string;
          start_date_local: string;
          distance: number;
          total_elevation_gain: number;
          moving_time: number;
        }[]
      >(token, "/athlete/activities?per_page=30"),
    ]);

    return {
      kind: "ok",
      profile: {
        id: athlete.id,
        name: [athlete.firstname, athlete.lastname].filter(Boolean).join(" ") || `Strava ${athlete.id}`,
        username: athlete.username || undefined,
        image: athlete.profile?.startsWith("http") ? athlete.profile : undefined,
        city: athlete.city || undefined,
        country: athlete.country || undefined,
        since: athlete.created_at,
        premium: !!(athlete.premium || athlete.summit),
        ytd: totals(stats.ytd_run_totals),
        recent: totals(stats.recent_run_totals),
        all: totals(stats.all_run_totals),
        shoes: (athlete.shoes ?? [])
          .map((s) => ({ id: s.id, name: s.name, distance: s.distance, primary: s.primary, retired: !!s.retired }))
          .sort((a, b) => Number(a.retired) - Number(b.retired) || Number(b.primary) - Number(a.primary) || b.distance - a.distance),
        clubs: (athlete.clubs ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          url: `https://www.strava.com/clubs/${c.url || c.id}`,
          image: c.profile_medium?.startsWith("http") ? c.profile_medium : undefined,
          members: c.member_count ?? 0,
        })),
        runs: activities
          .filter((a) => RUNS.has(a.sport_type ?? a.type))
          .slice(0, 8)
          .map((a) => ({
            id: a.id,
            name: a.name,
            type: a.sport_type ?? a.type,
            trail: (a.sport_type ?? a.type) === "TrailRun",
            date: a.start_date_local,
            distance: a.distance,
            elevation: a.total_elevation_gain,
            movingTime: a.moving_time,
          })),
      },
    };
  } catch (e) {
    console.error("[strava]", e instanceof Error ? e.message : e);
    return { kind: "error" };
  }
}
