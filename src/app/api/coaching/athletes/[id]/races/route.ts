import { getRaces, pairOr, putRace, type Ctx } from "@/lib/coaching/routes";

export async function GET(_: Request, { params }: Ctx) {
  const p = await pairOr(params);
  return "response" in p ? p.response : getRaces(p.db, p.who);
}

export async function POST(request: Request, { params }: Ctx) {
  const p = await pairOr(params);
  return "response" in p ? p.response : putRace(p.db, p.who, request);
}
