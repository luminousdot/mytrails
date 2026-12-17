import { redirect } from "next/navigation";
import { localePath } from "../../../i18n";
import { pageLang } from "../../../i18n/server";

/** The library is the coach's only screen for now; Today comes later. */
export default async function CoachPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await pageLang(params);
  redirect(localePath(lang, "/coach/library"));
}
