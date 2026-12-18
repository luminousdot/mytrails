import { deleteRace, pairOr, putRace, type Ctx } from "@/lib/coaching/routes";

export async function PUT(request: Request, { params }: Ctx<"race">) {
  const p = await pairOr(params);
  return "response" in p ? p.response : putRace(p.db, p.who, request, (await params).race);
}

export async function DELETE(_: Request, { params }: Ctx<"race">) {
  const p = await pairOr(params);
  return "response" in p ? p.response : deleteRace(p.db, p.who, (await params).race);
}
