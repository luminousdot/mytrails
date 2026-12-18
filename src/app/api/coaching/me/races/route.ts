import { athleteOr } from "@/lib/coaching/access";
import { getRaces, putRace } from "@/lib/coaching/routes";

export async function GET() {
  const a = await athleteOr();
  return "response" in a ? a.response : getRaces(a.athlete.db, { athleteId: a.athlete.userId });
}

export async function POST(request: Request) {
  const a = await athleteOr();
  return "response" in a ? a.response : putRace(a.athlete.db, { athleteId: a.athlete.userId }, request);
}
