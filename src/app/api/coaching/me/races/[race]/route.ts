import { athleteOr } from "@/lib/coaching/access";
import { deleteRace, putRace } from "@/lib/coaching/routes";

type Context = { params: Promise<{ race: string }> };

export async function PUT(request: Request, { params }: Context) {
  const a = await athleteOr();
  return "response" in a ? a.response : putRace(a.athlete.db, { athleteId: a.athlete.userId }, request, (await params).race);
}

export async function DELETE(_: Request, { params }: Context) {
  const a = await athleteOr();
  return "response" in a ? a.response : deleteRace(a.athlete.db, { athleteId: a.athlete.userId }, (await params).race);
}
