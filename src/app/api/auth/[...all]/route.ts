import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "../../../../lib/auth/server";

// Better Auth's endpoints: email codes, sessions, sign out (and Strava next).
const handler = async (request: Request) => (await getAuth()).handler(request);
export const { GET, POST } = toNextJsHandler(handler);
