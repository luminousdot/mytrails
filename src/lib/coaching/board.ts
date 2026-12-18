// What the coach's calendar holds, and how it changes. Pure: no React, no fetch.
// The screen only shows what the server confirmed: `put` and `restored` carry the
// server's copy, and a load replaces just the days it asked for.
import type { Planned } from "./days";

export type Board = {
  today: string;
  focus: string;
  plan: Planned[];
  picked: string | null;
  open: string | null;
  removed: Planned | null;
  /** Confirmed changes a load that was already on its way may not know about: id → version. */
  local: Record<string, number>;
};

export type BoardAction =
  | { type: "loaded"; from: string; to: string; plan: Planned[] }
  | { type: "focus"; day: string }
  | { type: "pick"; workoutId: string | null }
  | { type: "open"; id: string | null }
  | { type: "put"; planned: Planned }
  | { type: "removed"; id: string }
  | { type: "restored"; planned: Planned };

export function startBoard(today: string, plan: Planned[]): Board {
  return { today, focus: today, plan, picked: null, open: null, removed: null, local: {} };
}

const without = (o: Record<string, number>, id: string) => {
  const next = { ...o };
  delete next[id];
  return next;
};

export function board(s: Board, a: BoardAction): Board {
  switch (a.type) {
    case "loaded": {
      const inRange = (p: Planned) => p.day >= a.from && p.day <= a.to;
      const known = new Map(a.plan.map((p) => [p.id, p]));
      const local = { ...s.local };
      // A change confirmed after this load was asked for stays until a load knows it.
      const kept = s.plan.filter((p) => {
        const reply = known.get(p.id);
        if (reply) {
          if (reply.version >= (local[p.id] ?? 0)) delete local[p.id];
          return reply.version < (local[p.id] ?? 0);
        }
        return !inRange(p) || p.id in local;
      });
      const keptIds = new Set(kept.map((p) => p.id));
      return { ...s, local, plan: [...kept, ...a.plan.filter((p) => !keptIds.has(p.id))] };
    }
    case "focus":
      return { ...s, focus: a.day };
    case "pick":
      return { ...s, picked: a.workoutId, open: a.workoutId ? null : s.open };
    case "open":
      return { ...s, open: a.id, picked: a.id ? null : s.picked };
    case "put":
      return {
        ...s,
        plan: [...s.plan.filter((p) => p.id !== a.planned.id), a.planned],
        local: { ...s.local, [a.planned.id]: a.planned.version },
        removed: s.removed?.id === a.planned.id ? null : s.removed,
      };
    case "removed": {
      const gone = s.plan.find((p) => p.id === a.id) ?? null;
      return { ...s, plan: s.plan.filter((p) => p.id !== a.id), removed: gone, open: s.open === a.id ? null : s.open, local: without(s.local, a.id) };
    }
    case "restored":
      return { ...s, plan: [...s.plan.filter((p) => p.id !== a.planned.id), a.planned], removed: null, local: { ...s.local, [a.planned.id]: a.planned.version } };
  }
}
