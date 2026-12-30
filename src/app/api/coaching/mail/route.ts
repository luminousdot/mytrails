import { problem, readBody, signedInOr } from "@/lib/coaching/access";
import { setMail } from "@/lib/coaching/messages";

/** Turns emails about new messages on or off. */
export async function PUT(request: Request) {
  const a = await signedInOr();
  if ("response" in a) return a.response;
  const { on } = await readBody(request);
  if (typeof on !== "boolean") return problem(400, "bad request");
  await setMail(a.user.db, a.user.userId, on);
  return Response.json({ ok: true });
}
