import Anthropic from "@anthropic-ai/sdk";
import { coachOr, isUuid, problem, readBody } from "../../../../lib/coaching/access";
import { createWorkout, findTyped, getWorkout, takeTypingTurn, updateWorkout } from "../../../../lib/coaching/library";
import { MAX_TEXT } from "../../../../lib/coaching/limits";
import { DAILY_LIMIT, draftWorkout } from "../../../../lib/coaching/typing";
import { fromDraft } from "../../../../lib/coaching/workout";

/**
 * Turns typed text into a workout and saves it: a new one, or with an `id` a
 * change to that one. Answers "unclear" with a question, and saves nothing,
 * when the text doesn't describe a workout. The same requestId again gets the
 * same answer, without calling the model or counting a turn.
 */
export async function POST(request: Request) {
  const who = await coachOr();
  if ("response" in who) return who.response;
  const { db, userId } = who.coach;

  const body = await readBody(request);
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const lang = body.lang === "en" ? "en" : "sr";
  if (!text || text.length > MAX_TEXT || !isUuid(body.requestId)) return problem(400, "bad text");

  const changing = body.id !== undefined;
  if (changing && (!isUuid(body.id) || !Number.isInteger(body.version))) return problem(400, "bad workout");
  const requestId = body.requestId;
  const before = await findTyped(db, userId, requestId);
  if (before) return Response.json({ kind: "saved", workout: before.workout, ...before.reply });

  const current = changing ? await getWorkout(db, userId, body.id as string) : null;
  if (changing && !current) return problem(404, "not found");
  if (current && current.version !== body.version) return problem(409, "newer version", { workout: current });

  const today = new Date().toISOString().slice(0, 10);
  if (!(await takeTypingTurn(db, userId, today, DAILY_LIMIT))) return problem(429, "daily limit");

  let client: Anthropic;
  try {
    client = new Anthropic();
  } catch {
    return problem(502, "model failed"); // no API key
  }
  const result = await draftWorkout(client, { text, lang, current: current ?? undefined });
  if (!result.ok) return problem(502, "model failed");
  const { draft } = result;
  if (draft.status === "unclear") return Response.json({ kind: "unclear", question: draft.question });

  const { workout, warnings } = fromDraft(draft);
  if (!workout) return problem(502, "model failed");
  const reply = { assumptions: draft.assumptions.slice(0, 4), warnings };
  const saved = current
    ? await updateWorkout(db, userId, current.id, workout, current.version, { requestId, reply })
    : await createWorkout(db, userId, workout, requestId, reply);
  if (saved === "stale") {
    // The same request may have got there first.
    const twin = await findTyped(db, userId, requestId);
    if (twin) return Response.json({ kind: "saved", workout: twin.workout, ...twin.reply });
  }
  if (saved === "stale") return problem(409, "newer version", { workout: await getWorkout(db, userId, current!.id) });
  if (!saved) return problem(404, "not found");
  return Response.json({ kind: "saved", workout: saved, ...reply });
}
