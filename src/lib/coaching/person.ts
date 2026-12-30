// A runner's profile and the consent they give on joining. Pure.

/** Changes when the consent text changes; joining with an older one is refused. */
export const CONSENT_VERSION = "2026-12-30b";
export const HOURS = ["0-4", "4-6", "6-8", "8+"] as const;
export type Profile = { name: string; hours: (typeof HOURS)[number] | null; days: number[] /* 0 = Monday */; injuries: string };

/** A profile as typed, or null. Days come back in order; a repeated day is refused. */
export function cleanProfile(x: unknown): Profile | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Record<string, unknown>;
  const name = typeof p.name === "string" ? p.name.trim() : "";
  if (name.length < 1 || name.length > 80) return null;
  const hours = p.hours ?? null;
  if (hours !== null && !(HOURS as readonly unknown[]).includes(hours)) return null;
  const days = p.days ?? [];
  if (!Array.isArray(days) || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6) || new Set(days).size !== days.length)
    return null;
  const injuries = p.injuries ?? "";
  if (typeof injuries !== "string" || injuries.trim().length > 1000) return null;
  return { name, hours: hours as Profile["hours"], days: [...(days as number[])].sort((a, b) => a - b), injuries: injuries.trim() };
}
