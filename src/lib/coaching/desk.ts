// What's on the library screen: the workouts, the open panel, the typed text
// and what can be undone. Replies can arrive after the coach has moved on, or
// after another window saved, so every change goes through here, where it's
// tested without a browser.

import type { SavedWorkout } from "./library";
import type { Warning } from "./workout";

/** `key` tells one opening of the editor from the next. */
export type View = { mode: "type" } | { mode: "open"; id: string } | { mode: "edit"; id: string | null; key: number };

export type Notice =
  | { kind: "created" | "changed"; assumptions: string[]; warnings: Warning[]; text?: string }
  | { kind: "newer" };

export type Desk = {
  workouts: SavedWorkout[];
  view: View;
  text: string;
  /** The open editor has unsaved changes. */
  dirty: boolean;
  /** The last thing done to each workout, shown when it's open. */
  notices: Record<string, Notice | undefined>;
  /** The last deleted workout, which can be brought back. */
  deleted: SavedWorkout | null;
  failed: boolean;
  fresh: string[];
  /** Earlier versions of each workout, for going back until the page is left. */
  earlier: Record<string, SavedWorkout[] | undefined>;
};

type Said = { assumptions: string[]; warnings: Warning[] };
export type Action =
  | { type: "go"; view: View }
  | { type: "text"; text: string }
  | { type: "dirty"; dirty: boolean }
  | ({ type: "typed"; workout: SavedWorkout; sent: string } & Said)
  | ({ type: "changed"; before: SavedWorkout; after: SavedWorkout } & Said)
  /** Saved by the editor opened as `key`; `before` is null for a new workout or a copy. */
  | { type: "edited"; key: number; before: SavedWorkout | null; after: SavedWorkout }
  /** A version someone saved in another window. */
  | { type: "outside"; workout: SavedWorkout }
  | { type: "undone"; workout: SavedWorkout }
  | { type: "undoneCreate"; workout: SavedWorkout; text?: string }
  | { type: "deleted"; workout: SavedWorkout }
  | { type: "restored"; workout: SavedWorkout }
  | { type: "failed" };

export const startDesk = (workouts: SavedWorkout[]): Desk => ({
  workouts, view: { mode: "type" }, text: "", dirty: false, notices: {}, deleted: null, failed: false, fresh: [], earlier: {},
});

const put = (s: Desk, w: SavedWorkout) =>
  [w, ...s.workouts.filter((x) => x.id !== w.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const created = (s: Desk, w: SavedWorkout, notice: Notice): Desk =>
  ({ ...s, workouts: put(s, w), fresh: [...s.fresh, w.id], notices: { ...s.notices, [w.id]: notice }, failed: false });

const changed = (s: Desk, before: SavedWorkout, after: SavedWorkout, said: Said): Desk => ({
  ...s, workouts: put(s, after), failed: false,
  earlier: { ...s.earlier, [after.id]: [...(s.earlier[after.id] ?? []), before] },
  notices: { ...s.notices, [after.id]: { kind: "changed", ...said } },
});

/** Takes a workout off the list, and closes it if it's the one open. An editor stays. */
const without = (s: Desk, id: string): Desk => ({
  ...s, workouts: s.workouts.filter((w) => w.id !== id), failed: false, notices: { ...s.notices, [id]: undefined },
  view: s.view.mode === "open" && s.view.id === id ? { mode: "type" } : s.view,
});

export function desk(s: Desk, a: Action): Desk {
  switch (a.type) {
    case "go":
      return { ...s, view: a.view, dirty: false, failed: false };
    case "text":
      return { ...s, text: a.text };
    case "dirty":
      return { ...s, dirty: a.dirty };
    case "typed": {
      const next = created(s, a.workout, { kind: "created", assumptions: a.assumptions, warnings: a.warnings, text: a.sent });
      // Text typed since then is the next workout: leave it, and the coach, alone.
      if (s.text !== a.sent) return next;
      return { ...next, text: "", view: s.view.mode === "type" ? { mode: "open", id: a.workout.id } : s.view };
    }
    case "changed":
      return changed(s, a.before, a.after, { assumptions: a.assumptions, warnings: a.warnings });
    case "edited": {
      const said = { assumptions: [], warnings: [] };
      const next = a.before ? changed(s, a.before, a.after, said) : created(s, a.after, { kind: "created", ...said });
      const here = s.view.mode === "edit" && s.view.key === a.key;
      return here ? { ...next, dirty: false, view: { mode: "open", id: a.after.id } } : next;
    }
    case "outside":
      // Undoing from here would silently remove the other window's work.
      return {
        ...s, workouts: put(s, a.workout), failed: false,
        earlier: { ...s.earlier, [a.workout.id]: undefined }, notices: { ...s.notices, [a.workout.id]: { kind: "newer" } },
      };
    case "undone":
      return {
        ...s, workouts: put(s, a.workout), failed: false, notices: { ...s.notices, [a.workout.id]: undefined },
        earlier: { ...s.earlier, [a.workout.id]: (s.earlier[a.workout.id] ?? []).slice(0, -1) },
      };
    case "undoneCreate": {
      const next = without(s, a.workout.id);
      return a.text && !s.text ? { ...next, text: a.text } : { ...next, deleted: a.workout };
    }
    case "deleted":
      return { ...without(s, a.workout.id), deleted: a.workout };
    case "restored":
      return {
        ...s, workouts: put(s, a.workout), failed: false, deleted: s.deleted?.id === a.workout.id ? null : s.deleted,
        view: s.view.mode === "type" ? { mode: "open", id: a.workout.id } : s.view,
      };
    case "failed":
      return { ...s, failed: true };
  }
}
