// Calls to the coaching routes from the screens. A dropped connection comes
// back as status 0, so callers only ever look at the status.

import type { Note, Planned, Race, RaceInput } from "../../lib/coaching/days";
import type { SavedWorkout } from "../../lib/coaching/library";
import type { FeedRun, Report } from "../../lib/coaching/report";
import type { Conversation, Message, Unread } from "../../lib/coaching/talk";
import type { Profile } from "../../lib/coaching/person";
import type { Warning, Workout } from "../../lib/coaching/workout";

export type Reply<T> = { status: number; data: Partial<T> };

async function call<T>(url: string, method: string, body?: unknown): Promise<Reply<T>> {
  try {
    const r = await fetch(url, body === undefined ? { method, cache: "no-store" } : { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, data: ((await r.json().catch(() => ({}))) ?? {}) as Partial<T> };
  } catch {
    return { status: 0, data: {} };
  }
}

const BASE = "/api/coaching/workouts";
export type Typed = { kind: "saved" | "unclear"; question: string; workout: SavedWorkout; assumptions: string[]; warnings: Warning[] };

export const createWorkout = (workout: Workout, requestId: string) => call<{ workout: SavedWorkout }>(BASE, "POST", { workout, requestId });
export const saveWorkout = (id: string, workout: Workout, version: number) =>
  call<{ workout: SavedWorkout }>(`${BASE}/${id}`, "PUT", { workout, version });
export const deleteWorkout = (id: string, version: number) =>
  call<{ workout: SavedWorkout }>(`${BASE}/${id}`, "PATCH", { deleted: true, version });
export const restoreWorkout = (id: string) => call<{ ok: boolean }>(`${BASE}/${id}`, "PATCH", { deleted: false });
export const typeWorkout = (body: { text: string; lang: string; requestId: string; id?: string; version?: number }) =>
  call<Typed>("/api/coaching/type", "POST", body);

// Invites and joining.
export const createInvite = () => call<{ id: string; token: string; expiresAt: string }>("/api/coaching/invites", "POST", {});
export const cancelInvite = (id: string) => call<{ ok: boolean }>(`/api/coaching/invites/${id}`, "DELETE", {});
export type Joining = { token: string; adult: boolean; health: boolean; ai: boolean; consent: string; profile: Profile; race: RaceInput | null };
export const acceptInvite = (body: Joining) => call<{ ok: boolean; error: string }>("/api/coaching/invites/accept", "POST", body);

// A runner's plan, from the coach's side.
const athlete = (id: string) => `/api/coaching/athletes/${encodeURIComponent(id)}`;
export async function loadPlan(id: string, from: string, to: string): Promise<Reply<{ plan: Planned[]; runs: FeedRun[] }>> {
  try {
    const r = await fetch(`${athlete(id)}/plan?from=${from}&to=${to}`, { cache: "no-store" });
    return { status: r.status, data: ((await r.json().catch(() => ({}))) ?? {}) as Partial<{ plan: Planned[]; runs: FeedRun[] }> };
  } catch {
    return { status: 0, data: {} };
  }
}
type One = { planned: Planned };
export const placeWorkout = (id: string, day: string, workoutId: string, requestId: string) =>
  call<One>(`${athlete(id)}/plan`, "POST", { day, workoutId, requestId });
export const placeRest = (id: string, day: string, requestId: string) => call<One>(`${athlete(id)}/plan`, "POST", { day, rest: true, requestId });
export const placeNote = (id: string, day: string, note: Note, requestId: string) =>
  call<One>(`${athlete(id)}/plan`, "POST", { day, note, requestId });
export const savePlanned = (id: string, plannedId: string, change: { workout: Workout } | { note: Note }, version: number) =>
  call<One>(`${athlete(id)}/plan/${plannedId}`, "PUT", { ...change, version });
export const movePlanned = (id: string, plannedId: string, day: string, version: number) =>
  call<One>(`${athlete(id)}/plan/${plannedId}`, "PATCH", { day, version });
export const removePlanned = (id: string, plannedId: string, version: number) =>
  call<One>(`${athlete(id)}/plan/${plannedId}`, "PATCH", { removed: true, version });
export const restorePlanned = (id: string, plannedId: string) => call<One>(`${athlete(id)}/plan/${plannedId}`, "PATCH", { removed: false });
export const publishPlanned = (id: string, items: { id: string; version: number }[]) =>
  call<{ published: Planned[] }>(`${athlete(id)}/publish`, "POST", { items });
export const endCoaching = (id: string) => call<{ ok: boolean }>(athlete(id), "DELETE", {});

// Races, from either side: the coach passes the runner's id, the runner passes null.
const races = (id: string | null) => (id ? `${athlete(id)}/races` : "/api/coaching/me/races");
export const saveRace = (id: string | null, race: RaceInput & { main: boolean }, raceId?: string) =>
  call<{ race: Race }>(raceId ? `${races(id)}/${raceId}` : races(id), raceId ? "PUT" : "POST", { race });
export const removeRace = (id: string | null, raceId: string) => call<{ ok: boolean }>(`${races(id)}/${raceId}`, "DELETE", {});

// How a workout went, from the runner's side. `extra` is for a run nobody planned, and then the id is the run's own.
export const saveReport = (id: string, report: Report, extra?: { day: string; name: string }) =>
  call<{ run: FeedRun; twice: string }>(`/api/coaching/me/runs/${id}`, "PUT", { report, extra });
export const removeReport = (id: string) => call<{ ok: boolean }>(`/api/coaching/me/runs/${id}`, "DELETE", {});
/** What a run from a file could be, and the day it was added if it already was. */
export const loadDay = (day: string, start: string) =>
  call<{ planned: Planned[]; runs: FeedRun[]; twice: string | null }>(`/api/coaching/me/runs?day=${day}&start=${encodeURIComponent(start)}`, "GET");

/** Whose conversation: the runner's id for a coach, null for the runner's own. */
export type TalkTo = string | null;
const talk = (to: TalkTo) => (to === null ? "/api/coaching/me/messages" : `${athlete(to)}/messages`);
export const sendMessage = (to: TalkTo, m: { id: string; text: string; run?: string }) => call<{ message: Message }>(talk(to), "POST", m);
export const loadMessages = (to: TalkTo, before: number) => call<Conversation>(`${talk(to)}?before=${before}`, "GET");
/** Marks everything up to seq as read and brings what is newer. */
export const readMessages = (to: TalkTo, seq: number) => call<{ messages: Message[]; open: boolean }>(talk(to), "PUT", { seq });
export const loadUnread = () => call<Unread>("/api/coaching/unread", "GET");
export const setMail = (on: boolean) => call<{ ok: boolean }>("/api/coaching/mail", "PUT", { on });
export const reactTo = (run: string, reaction: string, on: boolean) => call<{ ok: boolean }>(`/api/coaching/runs/${run}/reactions`, "PUT", { reaction, on });

// The runner's own settings.
export const saveProfile = (profile: Profile) => call<{ ok: boolean }>("/api/coaching/me/profile", "PUT", { profile });
export const setAi = (on: boolean) => call<{ ok: boolean }>("/api/coaching/me/ai", "PUT", { on });
export const endMyCoaching = () => call<{ ok: boolean }>("/api/coaching/me/end", "POST", {});
export const deleteMe = () => call<{ ok: boolean }>("/api/coaching/me", "DELETE", {});
