import "server-only";

// Route handlers shared by the coach's and the runner's sides, and the checks
// every /athletes/[id] route starts with.

import { coachOr, isPersonId, isUuid, problem, readBody } from "./access";
import { cleanRace } from "./days";
import type { Db } from "./library";
import { listRaces, removeRace, saveRace } from "./people";

export type Pair = { coachId: string; athleteId: string };
export type Ctx<P extends string = never> = { params: Promise<{ id: string } & { [K in P]: string }> };

/** The coach and the runner in the address, or the response to send back. */
export async function pairOr(params: Promise<{ id: string }>): Promise<{ db: Db; who: Pair } | { response: Response }> {
  const auth = await coachOr();
  if ("response" in auth) return auth;
  const { id } = await params;
  if (!isPersonId(id)) return { response: problem(400, "bad id") };
  return { db: auth.coach.db, who: { coachId: auth.coach.userId, athleteId: id } };
}

type Who = { athleteId: string; coachId?: string };

export async function getRaces(db: Db, who: Who) {
  const races = await listRaces(db, who);
  return races ? Response.json({ races }) : problem(404, "not found");
}

/** Adds a race (no id) or changes one. */
export async function putRace(db: Db, who: Who, request: Request, id?: string) {
  if (id !== undefined && !isUuid(id)) return problem(400, "bad id");
  const body = await readBody(request);
  const raw = body.race as Record<string, unknown> | undefined;
  const race = cleanRace(raw);
  if (!race || typeof raw?.main !== "boolean") return problem(400, "bad race");
  const saved = await saveRace(db, who, { ...race, main: raw.main, ...(id ? { id } : {}) });
  return saved ? Response.json({ race: saved }) : problem(404, "not found");
}

export async function deleteRace(db: Db, who: Who, id: string) {
  if (!isUuid(id)) return problem(400, "bad id");
  return (await removeRace(db, who, id)) ? Response.json({ ok: true }) : problem(404, "not found");
}
