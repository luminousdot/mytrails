import { isUuid, problem, readBody } from "@/lib/coaching/access";
import { publish } from "@/lib/coaching/plan";
import { pairOr, type Ctx } from "@/lib/coaching/routes";

/** Publishes the versions the coach was looking at. Answers with the ones it published. */
export async function POST(request: Request, { params }: Ctx) {
  const p = await pairOr(params);
  if ("response" in p) return p.response;
  const { items } = await readBody(request);
  const ok = Array.isArray(items) && items.length > 0 && items.length <= 100
    && items.every((x) => x && isUuid(x.id) && Number.isInteger(x.version));
  if (!ok) return problem(400, "bad items");
  const published = await publish(p.db, p.who, (items as { id: string; version: number }[]).map(({ id, version }) => ({ id, version })));
  return published ? Response.json({ published }) : problem(404, "not found");
}
