import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { NoPlan } from "@/components/coaching/NoPlan";
import { localePath } from "@/i18n";
import { pageLang } from "@/i18n/server";
import { getAccess } from "@/lib/coaching/access";
import type { Db } from "@/lib/coaching/library";
import { getMe, type Me } from "@/lib/coaching/people";

export type Params = Promise<{ lang: string }>;

/**
 * The checks every page of the runner's own shares: coaching on, signed in (else to sign-in
 * and back to `page`), and someone who joined. Either what to show instead, or what the
 * page needs. Call it inside Suspense.
 */
export async function openMe(params: Params, page: string): Promise<{ show: ReactNode } | { db: Db; userId: string; me: Me }> {
  await connection();
  const { lang } = await pageLang(params);
  const access = await getAccess();
  if (access.kind === "off") notFound();
  if (access.kind === "signed-out") redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, page))}`);
  const me = access.athlete ? await getMe(access.db, access.userId) : null;
  if (me) return { db: access.db, userId: access.userId, me };
  if (access.coach) return { show: <NoPlan /> };
  redirect(localePath(lang, "/coach"));
}
