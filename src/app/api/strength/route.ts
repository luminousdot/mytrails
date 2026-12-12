import { getSession } from "../../../lib/auth/session";
import { readDoc, writeDoc } from "../../../lib/store";
import { appendSession, EMPTY_LOG, sanitizeLog, type StrengthLog } from "../../../lib/strength";

/**
 * The signed-in runner's leg strength log (/tools/leg-strength): sessions and
 * the last weight per exercise. Signed out, the tool works without a log.
 */

const key = (userId: string) => `strength/${userId}`;

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ log: null });
  const stored = await readDoc<StrengthLog>(key(session.user.id), EMPTY_LOG);
  return Response.json({ log: sanitizeLog(stored) ?? EMPTY_LOG });
}

/** Adds one finished session. The server appends, so a phone and a laptop never overwrite each other. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "signed out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { session?: unknown } | null;
  const stored = sanitizeLog(await readDoc<StrengthLog>(key(session.user.id), EMPTY_LOG)) ?? EMPTY_LOG;
  const log = appendSession(stored, body?.session);
  if (!log) return Response.json({ error: "bad session" }, { status: 400 });
  await writeDoc(key(session.user.id), log);
  return Response.json({ log });
}
