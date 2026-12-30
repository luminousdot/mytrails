import { athleteOr } from "@/lib/coaching/access";
import type { Db } from "@/lib/coaching/library";
import type { Who } from "@/lib/coaching/messages";
import { getMessages, postMessage, putRead } from "@/lib/coaching/talkRoutes";

/** The runner's conversation with their coach. */
const mine = (handle: (db: Db, who: Who, request: Request) => Promise<Response>) => async (request: Request) => {
  const a = await athleteOr();
  return "response" in a ? a.response : handle(a.athlete.db, { athleteId: a.athlete.userId }, request);
};

export const GET = mine(getMessages);
export const POST = mine(postMessage);
export const PUT = mine(putRead);
