import { problem, signedInOr } from "@/lib/coaching/access";
import { exportAthlete } from "@/lib/coaching/plan";

/** Everything coaching holds about the runner, as a file. */
export async function GET() {
  const auth = await signedInOr();
  if ("response" in auth) return auth.response;
  const data = await exportAthlete(auth.user.db, auth.user.userId);
  if (!data) return problem(404, "nothing");
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="mytrail-coaching.json"',
      "cache-control": "no-store",
    },
  });
}
