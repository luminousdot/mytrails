import { getSession } from "../../../lib/auth/session";
import { readDoc, writeDoc } from "../../../lib/store";
import { EMPTY_LOG, sanitizeLog, type StrengthLog } from "../../../lib/strength";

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

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "signed out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { log?: unknown } | null;
  const log = sanitizeLog(body?.log);
  if (!log) return Response.json({ error: "bad log" }, { status: 400 });
  await writeDoc(key(session.user.id), log);
  return Response.json({ log });
}
