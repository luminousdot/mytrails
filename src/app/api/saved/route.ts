import { getSession } from "../../../lib/auth/session";
import { readDoc, writeDoc } from "../../../lib/store";

/**
 * The signed-in runner's saved races (race ids), so "My races" follows them
 * across devices. Signed out, the browser keeps the list on its own.
 */

const key = (userId: string) => `saved/${userId}`;
const MAX = 500;

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ ids: null });
  return Response.json({ ids: await readDoc<string[]>(key(session.user.id), []) });
}

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "signed out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string" && x.length < 100) : null;
  if (!ids) return Response.json({ error: "ids must be a list" }, { status: 400 });
  const clean = [...new Set(ids)].slice(0, MAX);
  await writeDoc(key(session.user.id), clean);
  return Response.json({ ids: clean });
}
