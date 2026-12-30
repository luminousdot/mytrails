import { signedInOr } from "@/lib/coaching/access";
import { unread } from "@/lib/coaching/messages";

/** How many messages wait for the person asking. */
export async function GET() {
  const a = await signedInOr();
  if ("response" in a) return a.response;
  return Response.json(await unread(a.user.db, a.user.userId), { headers: { "cache-control": "no-store" } });
}
