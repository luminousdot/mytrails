import { isSuperadmin } from "../../../lib/auth/session";

/** Whether the signed-in account is the superadmin. The UI picker asks this before it turns on. */
export async function GET() {
  return Response.json({ ok: await isSuperadmin() });
}
