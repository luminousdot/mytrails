import type { Db } from "@/lib/coaching/library";
import type { Who } from "@/lib/coaching/messages";
import { pairOr, type Ctx } from "@/lib/coaching/routes";
import { getMessages, postMessage, putRead } from "@/lib/coaching/talkRoutes";

/** The coach's conversation with one runner. */
const theirs = (handle: (db: Db, who: Who, request: Request) => Promise<Response>) => async (request: Request, { params }: Ctx) => {
  const p = await pairOr(params);
  return "response" in p ? p.response : handle(p.db, p.who, request);
};

export const GET = theirs(getMessages);
export const POST = theirs(postMessage);
export const PUT = theirs(putRead);
