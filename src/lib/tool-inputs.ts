// What each free tool sends when a runner asks for their results by email.
// The server rebuilds the report from these answers (never from text the
// browser wrote), so `clean` checks every field before anything is used.
// Pure, no imports beyond types: the browser, the server and the tests read it.

import type { Answers } from "./shoes";
import type { Terrain } from "./trail-tools";

export type ToolInput =
  | { tool: "pace"; slug: string; dist: number; km: number; gain: number; terrain: Terrain; mode: "time" | "goal"; pace: string; goal: string; aid: number | null }
  | { tool: "predictor"; slug: string; dist: number; by: "index" | "pace"; index: number; pace: string; terrain: Terrain }
  | { tool: "nutrition"; slug: string; dist: number; km: number; gain: number; wtKg: number; tol: number; level: "fast" | "steady" | "relaxed" }
  | { tool: "season"; slug: string; dist: number; others: string[] }
  | { tool: "shoes"; answers: Answers };

export type ToolName = ToolInput["tool"];

const oneOf = <T extends string>(v: unknown, list: readonly T[]): v is T => typeof v === "string" && (list as readonly string[]).includes(v);
const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const slugOk = (v: unknown): string | null => (typeof v === "string" && /^[a-z0-9-]{0,120}$/.test(v) ? v : null);

const TERRAINS = ["smooth", "mixed", "technical"] as const;

/** The input if every field is in range, else null. */
export function clean(raw: unknown): ToolInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  switch (r.tool) {
    case "pace": {
      const slug = slugOk(r.slug), dist = num(r.dist, 0, 20), km = num(r.km, 0.1, 400), gain = num(r.gain, 0, 30000);
      const pace = text(r.pace, 8), goal = text(r.goal, 8);
      const aid = r.aid === null ? null : num(r.aid, 0, 600);
      if (slug === null || dist === null || km === null || gain === null || pace === null || goal === null) return null;
      if (!oneOf(r.terrain, TERRAINS) || !oneOf(r.mode, ["time", "goal"] as const) || (r.aid !== null && aid === null)) return null;
      return { tool: "pace", slug, dist, km, gain, terrain: r.terrain, mode: r.mode, pace, goal, aid };
    }
    case "predictor": {
      const slug = slugOk(r.slug), dist = num(r.dist, 0, 20), index = num(r.index, 0, 1000), pace = text(r.pace, 8);
      if (!slug || dist === null || index === null || pace === null) return null;
      if (!oneOf(r.by, ["index", "pace"] as const) || !oneOf(r.terrain, TERRAINS)) return null;
      return { tool: "predictor", slug, dist, by: r.by, index, pace, terrain: r.terrain };
    }
    case "nutrition": {
      const slug = slugOk(r.slug), dist = num(r.dist, 0, 20), km = num(r.km, 0.1, 400), gain = num(r.gain, 0, 30000);
      const wtKg = num(r.wtKg, 30, 150), tol = num(r.tol, 30, 120);
      if (slug === null || dist === null || km === null || gain === null || wtKg === null || tol === null) return null;
      if (!oneOf(r.level, ["fast", "steady", "relaxed"] as const)) return null;
      return { tool: "nutrition", slug, dist, km, gain, wtKg, tol, level: r.level };
    }
    case "season": {
      const slug = slugOk(r.slug), dist = num(r.dist, 0, 20);
      const others = Array.isArray(r.others) && r.others.length <= 20 ? r.others.map(slugOk) : null;
      if (!slug || dist === null || !others || others.some((o) => !o)) return null;
      return { tool: "season", slug, dist, others: others as string[] };
    }
    case "shoes": {
      const a = (r.answers ?? {}) as Record<string, unknown>;
      if (
        !oneOf(a.terrain, ["smooth", "mixed", "technical", "mud"] as const) ||
        !oneOf(a.distance, ["short", "long", "ultra"] as const) ||
        !oneOf(a.feel, ["cushioned", "balanced", "ground"] as const) ||
        !oneOf(a.drop, ["low", "mid", "high", "any"] as const) ||
        !oneOf(a.priority, ["light", "stable", "roomy", "value"] as const)
      ) return null;
      return { tool: "shoes", answers: { terrain: a.terrain, distance: a.distance, feel: a.feel, drop: a.drop, priority: a.priority } };
    }
    default:
      return null;
  }
}

export function validEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Where each tool lives, without the language. */
export const TOOL_PATHS: Record<ToolName, string> = {
  predictor: "/tools/race-time-predictor",
  pace: "/tools/trail-pace-calculator",
  nutrition: "/tools/fuel-planner",
  season: "/tools/season-planner",
  shoes: "/tools/shoe-finder",
};
