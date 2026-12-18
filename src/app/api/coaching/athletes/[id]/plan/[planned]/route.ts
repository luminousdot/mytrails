import { isUuid, problem, readBody } from "@/lib/coaching/access";
import { cleanNote, isDay, type Planned } from "@/lib/coaching/days";
import { getPlanned, movePlanned, setRemoved, updateNote, updatePlanned } from "@/lib/coaching/plan";
import { pairOr, type Ctx, type Pair } from "@/lib/coaching/routes";
import type { Db } from "@/lib/coaching/library";
import { sanitizeWorkout } from "@/lib/coaching/workout";

type Context = Ctx<"planned">;

/** 200 with the item, 409 with the current one when it changed elsewhere, or 404. */
async function answer(db: Db, who: Pair, id: string, result: Planned | "stale" | null) {
  if (result === "stale") {
    const current = await getPlanned(db, who, id);
    if (current) return problem(409, "newer version", { planned: current });
  }
  if (!result || result === "stale") return problem(404, "not found");
  return Response.json({ planned: result });
}

/** Changes a planned workout or note, over the version the coach was looking at. */
export async function PUT(request: Request, { params }: Context) {
  const p = await pairOr(params);
  if ("response" in p) return p.response;
  const { planned: id } = await params;
  const b = await readBody(request);
  if (!isUuid(id) || !Number.isInteger(b.version)) return problem(400, "bad request");
  const version = b.version as number;
  if (b.note !== undefined) {
    const note = cleanNote(b.note);
    if (!note) return problem(400, "bad note");
    return answer(p.db, p.who, id, await updateNote(p.db, p.who, id, note, version));
  }
  const workout = sanitizeWorkout(b.workout);
  if (!workout) return problem(400, "bad workout");
  return answer(p.db, p.who, id, await updatePlanned(p.db, p.who, id, workout, version));
}

/** Moves it (`day`), removes it (`removed: true`) or brings it back (`removed: false`). */
export async function PATCH(request: Request, { params }: Context) {
  const p = await pairOr(params);
  if ("response" in p) return p.response;
  const { planned: id } = await params;
  const b = await readBody(request);
  if (!isUuid(id)) return problem(400, "bad id");
  if (b.day !== undefined) {
    if (!isDay(b.day) || !Number.isInteger(b.version)) return problem(400, "bad request");
    return answer(p.db, p.who, id, await movePlanned(p.db, p.who, id, b.day, b.version as number));
  }
  if (typeof b.removed !== "boolean" || (b.removed && !Number.isInteger(b.version))) return problem(400, "bad request");
  const result = await setRemoved(p.db, p.who, id, b.removed, b.removed ? (b.version as number) : undefined);
  if (result === "stale") return answer(p.db, p.who, id, "stale");
  if (!result) return problem(404, "not found");
  return b.removed ? Response.json({ ok: true }) : answer(p.db, p.who, id, await getPlanned(p.db, p.who, id));
}
