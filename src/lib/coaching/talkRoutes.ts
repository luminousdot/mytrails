import "server-only";

// The conversation's routes, the same for the coach's side and the runner's, and the email about a new message.

import { after } from "next/server";
import { sendNewMessageNote } from "../auth/mail";
import { app } from "../../resources/app";
import { isUuid, problem, readBody, realEmail } from "./access";
import type { Db } from "./library";
import { claimMail, conversation, readUpTo, releaseMail, sendMessage, type Who } from "./messages";
import { cleanText, type Side } from "./talk";

const isSeq = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

/** Messages before ?before, for "show earlier". */
export async function getMessages(db: Db, who: Who, request: Request) {
  const before = Number(new URL(request.url).searchParams.get("before"));
  if (!isSeq(before) || !before) return problem(400, "bad request");
  const c = await conversation(db, who, before);
  return c ? Response.json(c) : problem(404, "not found");
}

/** "I have everything up to seq on screen": marks it read and answers with what is newer. */
export async function putRead(db: Db, who: Who, request: Request) {
  const { seq } = await readBody(request);
  if (!isSeq(seq)) return problem(400, "bad request");
  const r = await readUpTo(db, who, seq);
  return r ? Response.json(r) : problem(404, "not found");
}

export async function postMessage(db: Db, who: Who, request: Request) {
  const b = await readBody(request);
  const text = cleanText(b.text);
  const runId = b.run ?? null;
  if (!isUuid(b.id) || !text || (runId !== null && !isUuid(runId))) return problem(400, "bad message");
  const sent = await sendMessage(db, who, { id: b.id, text, runId });
  if (!sent) return problem(404, "not found");
  // After the answer: a slow or failing email never holds up or fails the message.
  if (sent.fresh) after(() => tell(db, sent.coachId, who.athleteId, who.coachId ? "runner" : "coach"));
  return Response.json({ message: sent.message });
}

/** Emails the other side that there is a message, never what it says. */
async function tell(db: Db, coachId: string, athleteId: string, to: Side) {
  try {
    const { rows } = await db.query<{ email: string; name: string }>(
      to === "coach"
        ? `select u.email, p.name from "user" u, coaching_profiles p where u.id = $1 and p.athlete_id = $2`
        : `select u.email, c.name from "user" u, coaching_coaches c where u.id = $2 and c.user_id = $1`,
      [coachId, athleteId],
    );
    const r = rows[0];
    if (!r || !realEmail(r.email) || !(await claimMail(db, coachId, athleteId, to))) return;
    const page = to === "coach" ? `/coach/athletes/${encodeURIComponent(athleteId)}/messages` : "/coach/messages";
    try {
      await sendNewMessageNote(r.email, r.name, app.baseURL + page);
    } catch (e) {
      await releaseMail(db, coachId, athleteId, to);
      throw e;
    }
  } catch (e) {
    console.error("[coaching] email about a new message failed:", e instanceof Error ? e.message : "unknown");
  }
}
