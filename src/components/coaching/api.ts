// Calls to the coaching routes from the screens. A dropped connection comes
// back as status 0, so callers only ever look at the status.

import type { SavedWorkout } from "../../lib/coaching/library";
import type { Warning, Workout } from "../../lib/coaching/workout";

type Reply<T> = { status: number; data: Partial<T> };

async function call<T>(url: string, method: string, body: unknown): Promise<Reply<T>> {
  try {
    const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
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
